// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";

import { criarBancoDeTeste } from "../../src/test/banco-de-teste";
import { anoDoTitulo, ETAPAS, extrair, transformar, type Bruto } from "../fontes/inep-ideb.ts";
import { n, s, xlsx } from "./xlsx-de-teste.ts";

// Título, cabeçalho, colunas do Ideb e linha de Floriano (rede pública) lidos dos três
// arquivos oficiais da divulgação do Ideb 2025, em 17/12/2026.
const bruto = JSON.parse(
  readFileSync(join(__dirname, "fixtures", "inep-ideb-2025.json"), "utf8"),
) as Bruto;

const serie = (codigo: string) =>
  transformar(bruto)
    .valores.filter((v) => v.indicador_codigo === codigo)
    .map((v) => [v.periodo.slice(0, 4), v.valor]);

describe("INEP — Ideb", () => {
  it("lê a série da rede pública de Floriano, com uma casa decimal", () => {
    const lote = transformar(bruto);
    expect(lote.valores).toHaveLength(27);
    expect(lote.indicadores.map((i) => [i.codigo, i.granularidade, i.casas_decimais])).toEqual([
      ["inep_ideb_anos_iniciais", "bienal", 1],
      ["inep_ideb_anos_finais", "bienal", 1],
      ["inep_ideb_ensino_medio", "bienal", 1],
    ]);
    expect(serie("inep_ideb_anos_iniciais")).toEqual([
      ["2005", 3.1],
      ["2007", 3.5],
      ["2009", 4.2],
      ["2011", 4.7],
      ["2013", 4.6],
      ["2015", 5.3],
      ["2017", 5.5],
      ["2019", 6],
      ["2021", 5.5],
      ["2023", 5.9],
      ["2025", 6.1],
    ]);
    expect(serie("inep_ideb_anos_finais").at(2)).toEqual(["2009", 3.7]);
    expect(serie("inep_ideb_ensino_medio")).toEqual([
      ["2017", 3.5],
      ["2019", 4],
      ["2021", 4.4],
      ["2023", 4.4],
      ["2025", 5],
    ]);
  });

  it("acha o ano no título da coluna, sem a chamada de nota", () => {
    expect(anoDoTitulo("IDEB\r\n2005\r\n(N x P)")).toBe(2005);
    expect(anoDoTitulo("IDEB\r\n20212\r\n(N x P)")).toBe(2021);
    expect(anoDoTitulo("IDEB\r\n20211\r\n(N x P)")).toBe(2021);
    expect(anoDoTitulo("Nota SAEB - 2021")).toBeNull();
  });

  it("falha se o leiaute mudar, em vez de ler a coluna errada", () => {
    const codigo = structuredClone(bruto);
    codigo.anos_finais.edicoes[0]!.codigo = "VL_APROVACAO_2005";
    expect(() => transformar(codigo)).toThrow(/leiaute do Ideb mudou \(anos_finais\)/);

    const cabecalho = structuredClone(bruto);
    cabecalho.ensino_medio.cabecalho["D"] = "Dependência";
    expect(() => transformar(cabecalho)).toThrow(/D7 = "Dependência"/);

    const titulo = structuredClone(bruto);
    titulo.anos_iniciais.titulo = "Ensino Fundamental Regular - Anos Finais";
    expect(() => transformar(titulo)).toThrow(/título inesperado no Ideb \(anos_iniciais\)/);
  });

  it("marca índice não calculado como indisponível, nunca zero, e recusa marca desconhecida", () => {
    const sem = structuredClone(bruto);
    const coluna = sem.ensino_medio.edicoes[0]!.coluna;
    sem.ensino_medio.floriano[coluna] = "-";
    const v = transformar(sem).valores.find(
      (x) => x.indicador_codigo === "inep_ideb_ensino_medio" && x.periodo === "2017-01-01",
    );
    expect(v).toMatchObject({ valor: null, situacao: "indisponivel" });

    sem.ensino_medio.floriano[coluna] = "ND";
    expect(() => transformar(sem)).toThrow(/célula inesperada no Ideb: "ND"/);
  });

  it("extrai do zip oficial só o cabeçalho, as colunas do Ideb e a linha pública de Floriano", async () => {
    const textos = [
      "Sigla da UF",
      "Código do Município",
      "Nome do Município",
      "Rede",
      "IDEB\r\n2023\r\n(N x P)",
      "IDEB\r\n2025\r\n(N x P)",
      "VL_OBSERVADO_2023",
      "VL_OBSERVADO_2025",
      "PI",
      "2203909",
      "Floriano",
      "Municipal",
      "Pública",
      "Nota SAEB - 2025",
    ];
    const planilha = (titulo: number) =>
      `<row r="4">${s("A4", titulo)}</row>` +
      `<row r="7">${s("A7", 0)}${s("B7", 1)}${s("C7", 2)}${s("D7", 3)}${s("E7", 13)}${s("F7", 4)}${s("G7", 5)}</row>` +
      `<row r="10">${s("F10", 6)}${s("G10", 7)}</row>` +
      `<row r="20">${s("A20", 8)}${s("B20", 9)}${s("C20", 10)}${s("D20", 11)}${n("E20", 200)}${n("F20", 5)}${n("G20", 5.2)}</row>` +
      `<row r="21">${s("A21", 8)}${s("B21", 9)}${s("C21", 10)}${s("D21", 12)}${n("E21", 201)}${n("F21", 4.9000000000000004)}${n("G21", 5.0999999999999996)}</row>`;
    const titulos = Object.values(ETAPAS).map((e) => e.titulo);
    const zips = Object.fromEntries(
      Object.values(ETAPAS).map((e, i) => [
        e.arquivo,
        zipSync({
          "pasta/x.xlsx": xlsx({ Planilha: planilha(14 + i) }, [...textos, ...titulos]),
          "pasta/x.ods": strToU8("ods"),
        }),
      ]),
    );
    const urls: string[] = [];
    const r = await extrair({
      baixar: async (url) => {
        urls.push(url);
        return zips[url]!;
      },
    });
    expect(urls).toEqual(Object.values(ETAPAS).map((e) => e.arquivo));
    expect(r.anos_finais.edicoes.map((e) => [e.coluna, e.codigo])).toEqual([
      ["F", "VL_OBSERVADO_2023"],
      ["G", "VL_OBSERVADO_2025"],
    ]);
    const valores = transformar(r).valores.filter(
      (v) => v.indicador_codigo === "inep_ideb_anos_finais",
    );
    expect(valores.map((v) => [v.periodo, v.valor])).toEqual([
      ["2023-01-01", 4.9],
      ["2025-01-01", 5.1],
    ]);
  });

  it("gera lote aceito pela função real de ingestão", async () => {
    const { carregar } = await criarBancoDeTeste();
    expect(await carregar(transformar(bruto))).toMatchObject({ valores_alterados: 27 });
    expect(await carregar(transformar(bruto))).toMatchObject({ valores_alterados: 0 });
  }, 60_000);
});
