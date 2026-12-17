// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";

import { criarBancoDeTeste } from "../../src/test/banco-de-teste";
import {
  ANOS,
  anosDaExecucao,
  CABECALHO,
  extrair,
  transformar,
  urlDoAno,
  type Bruto,
} from "../fontes/inep-rendimento.ts";
import { n, s, xlsx } from "./xlsx-de-teste.ts";

// Título, cabeçalho e linha de Floriano (localização Total, dependência Total) lidos dos
// arquivos oficiais de 2019 a 2025, em 17/12/2026. O cabeçalho é igual em todos os anos.
const bruto = JSON.parse(
  readFileSync(join(__dirname, "fixtures", "inep-rendimento-2019-2025.json"), "utf8"),
) as Bruto;

const serie = (codigo: string) =>
  transformar(bruto)
    .valores.filter((v) => v.indicador_codigo === codigo)
    .map((v) => v.valor);

describe("INEP — Taxas de Rendimento Escolar", () => {
  it("lê aprovação e abandono de Floriano de 2019 a 2025, com uma casa decimal", () => {
    const lote = transformar(bruto);
    expect(lote.valores).toHaveLength(42);
    expect(lote.indicadores.every((i) => i.unidade === "%" && i.casas_decimais === 1)).toBe(true);
    expect(serie("inep_aprovacao_ensino_medio")).toEqual([
      80.9, 84.9, 89.9, 89.7, 93.9, 94.7, 98.8,
    ]);
    expect(serie("inep_abandono_ensino_medio")).toEqual([6.4, 12, 6.8, 5.7, 0.7, 2.8, 0.3]);
    expect(serie("inep_aprovacao_anos_iniciais").at(-1)).toBe(97.9);
    expect(serie("inep_abandono_anos_finais").at(1)).toBe(7.2);
  });

  it("baixa todos os anos conferidos ou só os pedidos em INEP_ANOS", () => {
    expect(ANOS).toEqual([2019, 2020, 2021, 2022, 2023, 2024, 2025]);
    expect(anosDaExecucao("")).toEqual(ANOS);
    expect(anosDaExecucao("2025")).toEqual([2025]);
    expect(() => anosDaExecucao("2018")).toThrow(/INEP_ANOS inválido/);
    expect(urlDoAno(2020)).toBe(
      "https://download.inep.gov.br/informacoes_estatisticas/indicadores_educacionais/2020/tx_rend_municipios_2020.zip",
    );
    expect(() => urlDoAno(2018)).toThrow(/não conferido/);
  });

  it("falha se o leiaute ou o ano mudarem, em vez de ler a coluna errada", () => {
    const cabecalho = structuredClone(bruto);
    cabecalho.anos[3]!.cabecalho["AT8"] = "Anos Iniciais";
    expect(() => transformar(cabecalho)).toThrow(/rendimento 2022 mudou: AT8/);

    const ano = structuredClone(bruto);
    ano.anos[0]!.floriano["A"] = "2020";
    expect(() => transformar(ano)).toThrow(
      /linha de Floriano inválida nas taxas de rendimento 2019/,
    );

    const titulo = structuredClone(bruto);
    titulo.anos[0]!.titulo = "Taxas de Rendimento Escolar por município - 2020";
    expect(() => transformar(titulo)).toThrow(/título inesperado/);
  });

  it("marca etapa sem matrícula como indisponível, nunca zero", () => {
    const sem = structuredClone(bruto);
    sem.anos[0]!.floriano["T"] = "--";
    const v = transformar(sem).valores.find(
      (x) => x.indicador_codigo === "inep_aprovacao_ensino_medio" && x.periodo === "2019-01-01",
    );
    expect(v).toMatchObject({ valor: null, situacao: "indisponivel" });
    sem.anos[0]!.floriano["T"] = "*";
    expect(() => transformar(sem)).toThrow(/célula inesperada/);
  });

  it("extrai do zip oficial só o cabeçalho e a linha de Floriano com localização e rede Total", async () => {
    const refs = Object.entries(CABECALHO);
    const textos = [
      ...refs.map(([, t]) => t),
      "Taxas de Rendimento Escolar por município - 2025",
      "2203909",
      "Floriano",
      "Total",
      "Urbana",
    ];
    const ordem = (ref: string) => {
      const [, col] = /^([A-Z]+)/.exec(ref)!;
      return col!.length * 100 + col!.charCodeAt(col!.length - 1);
    };
    const linhaCab = (numero: number) =>
      `<row r="${numero}">${refs
        .filter(([r]) => r.endsWith(String(numero)))
        .sort(([a], [b]) => ordem(a) - ordem(b))
        .map(([r]) =>
          s(
            r,
            refs.findIndex(([x]) => x === r),
          ),
        )
        .join("")}</row>`;
    const k = refs.length;
    const linhaFloriano = (numero: number, localizacao: number, base: number) =>
      `<row r="${numero}">${n(`A${numero}`, 2025)}${s(`D${numero}`, k + 1)}${s(`E${numero}`, k + 2)}` +
      `${s(`F${numero}`, localizacao)}${s(`G${numero}`, k + 3)}${n(`I${numero}`, base)}` +
      `${n(`J${numero}`, base + 1)}${n(`T${numero}`, base + 2)}${n(`AS${numero}`, 0.2)}` +
      `${n(`AT${numero}`, 0.5)}${n(`BD${numero}`, 0.30000000000000004)}</row>`;
    const planilha =
      `<row r="4">${s("A4", k)}</row>` +
      linhaCab(6) +
      linhaCab(7) +
      linhaCab(8) +
      linhaFloriano(20, k + 3, 90) +
      linhaFloriano(21, k + 4, 50);
    const zip = zipSync({
      "tx/x.xlsx": xlsx({ "MUNICIPIOS ": planilha }, textos),
      "tx/x.ods": strToU8("ods"),
    });
    const r = await extrair({ anos: [2025], baixar: async () => zip });
    expect(r.anos[0]!.floriano["I"]).toBe("90");
    const valores = transformar(r).valores.map((v) => v.valor);
    expect(valores).toEqual([90, 91, 92, 0.2, 0.5, 0.3]);
  });

  it("gera lote aceito pela função real de ingestão", async () => {
    const { carregar } = await criarBancoDeTeste();
    expect(await carregar(transformar(bruto))).toMatchObject({ valores_alterados: 42 });
    expect(await carregar(transformar(bruto))).toMatchObject({ valores_alterados: 0 });
  }, 60_000);
});
