// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";

import { criarBancoDeTeste } from "../../src/test/banco-de-teste";
import {
  CODIGO_FONTE,
  FONTE,
  TOTAL_BANDA_LARGA,
  TOTAL_MOVEL,
  TOTAL_MOVEL_PRE_POS,
  URL_BANDA_LARGA,
  URL_MOVEL,
  extrair,
  somarBandaLarga,
  somarMovel,
  transformar,
  type Entrada,
} from "../fontes/anatel-acessos.ts";
import { abrirZipRemoto } from "../zip-remoto.ts";
import { servidorDeFaixas } from "./servidor-de-faixas.ts";

// Somas de dezembro dos arquivos reais da Anatel (banda larga 2007–2025, celular 2022–2025),
// com os totais nacionais publicados, extraídas em 18/12/2026.
const entrada = JSON.parse(
  readFileSync(join(__dirname, "fixtures", "anatel-acessos.json"), "utf8"),
) as Entrada;

const csv = (linhas: string[]) => strToU8(`\uFEFF${linhas.join("\r\n")}\r\n`);
const valor = (lote: ReturnType<typeof transformar>, codigo: string, ano: number) =>
  lote.valores.find((v) => v.indicador_codigo === codigo && v.periodo === `${ano}-01-01`);

// Banda larga com colunas em ordem diferente da dos arquivos novos, como no de 2015-2016.
const BANDA_LARGA = csv([
  "CNPJ;Código IBGE Município;Município;Meio de Acesso;Faixa de Velocidade;2024-11;2024-12;2025-12",
  "1;2203909;Floriano;Fibra;> 34Mbps;5;10;20",
  "1;2203909;Floriano;Rádio;2Mbps a 12Mbps;1;;3",
  '2;3545803;"Santa Bárbara d\'Oeste";Fibra;> 34Mbps;9;100;200',
]);
const MOVEL = csv([
  "CNPJ;Código IBGE Município;Tipo de Produto;Tecnologia Geração;2025-11;2025-12",
  "1;2203909;VOZ+DADOS;5G;1;4",
  "1;2203909;VOZ+DADOS;4G;1;6",
  "1;2203909;M2M;5G;1;50",
  "2;2211001;PONTO_DE_SERVICO;4G;1;7",
  "2;2211001;DADOS;4G;1;30",
]);

describe("Anatel — acessos", () => {
  const lote = transformar(entrada);

  it("lê banda larga desde 2007 e celular desde 2022 no eixo conectividade", () => {
    expect(lote.fonte.codigo).toBe(CODIGO_FONTE);
    expect(FONTE.licenca).toMatch(/Creative Commons Atribuição/);
    expect(lote.indicadores.every((i) => i.eixo === "conectividade")).toBe(true);
    expect(lote.valores).toHaveLength(19 * 3 + 4 * 2);
    expect(valor(lote, "anatel_banda_larga_acessos", 2007)?.valor).toBe(921);
    expect(valor(lote, "anatel_banda_larga_acessos", 2025)).toMatchObject({
      valor: 19061,
      situacao: "ok",
      observacao: "Dezembro de 2025; Anatel, arquivo Acessos_Banda_Larga_Fixa_2025_Colunas.csv.",
    });
    expect(valor(lote, "anatel_banda_larga_fibra", 2025)?.valor).toBe(97.3);
    expect(valor(lote, "anatel_banda_larga_alta_velocidade", 2025)?.valor).toBe(96.79);
    expect(valor(lote, "anatel_banda_larga_fibra", 2007)?.valor).toBe(0);
    expect(valor(lote, "anatel_celular_linhas", 2025)?.valor).toBe(77492);
    expect(valor(lote, "anatel_celular_5g", 2025)?.valor).toBe(16.48);
    expect(valor(lote, "anatel_celular_5g", 2024)?.valor).toBe(0);
    expect(valor(lote, "anatel_celular_linhas", 2021)).toBeUndefined();
  });

  it("para a carga se a soma não conferir com o total nacional da Anatel", () => {
    const errada = structuredClone(entrada);
    errada.banda_larga["2020"]!.brasil -= 1;
    expect(() => transformar(errada)).toThrow(/2020.*não confere com o total da Anatel/);
    const semTotal = structuredClone(entrada);
    semTotal.movel["2025"]!.brasil_todas_oficial = null;
    expect(() => transformar(semTotal)).toThrow(
      /M2M, dezembro de 2025: o total nacional da Anatel não tem esse mês/,
    );
  });

  it("soma dezembro de Floriano achando as colunas pelo nome", () => {
    expect(somarBandaLarga(BANDA_LARGA, "bl.csv")).toEqual({
      "2024": { arquivo: "bl.csv", total: 10, fibra: 10, acima_34: 10, brasil: 110 },
      "2025": { arquivo: "bl.csv", total: 23, fibra: 20, acima_34: 20, brasil: 223 },
    });
  });

  it("conta linhas de pessoas, sem M2M e pontos de serviço, e o 5G entre elas", () => {
    expect(somarMovel(MOVEL, "m.csv", "2025")).toEqual({
      arquivo: "m.csv",
      linhas: 10,
      linhas_5g: 4,
      brasil_linhas: 40,
      brasil_todas: 97,
    });
    // Semestre em curso, sem a coluna de dezembro: ainda não entra.
    expect(somarMovel(MOVEL, "m.csv", "2026")).toBeNull();
    const novo = csv([
      "Código IBGE Município;Tipo de Produto;Tecnologia Geração;2025-12",
      "1;IOT;5G;1",
    ]);
    expect(() => somarMovel(novo, "m.csv", "2025")).toThrow(/tipo de produto desconhecido/);
  });

  it("recusa arquivo com colunas faltando, linha quebrada ou valor que não é número", () => {
    expect(() => somarBandaLarga(csv(["Código IBGE Município;2025-12", "1;2"]), "x")).toThrow(
      /faltam as colunas Meio de Acesso, Faixa de Velocidade/,
    );
    const quebrada = csv([
      "Código IBGE Município;Meio de Acesso;Faixa de Velocidade;2025-12",
      "2203909;Fibra;> 34Mbps",
    ]);
    expect(() => somarBandaLarga(quebrada, "x")).toThrow(/linha 2 com 3 campos/);
    const texto = csv([
      "Código IBGE Município;Meio de Acesso;Faixa de Velocidade;2025-12",
      "2203909;Fibra;> 34Mbps;1,5",
    ]);
    expect(() => somarBandaLarga(texto, "x")).toThrow(/não é um número/);
  });

  it("baixa só os arquivos usados de cada zip e confere com os totais", async () => {
    const zips: Record<string, Uint8Array> = {
      [URL_BANDA_LARGA]: zipSync({
        "Acessos_Banda_Larga_Fixa_2024-2025_Colunas.csv": BANDA_LARGA,
        "Acessos_Banda_Larga_Fixa_2025.csv": strToU8("não deve ser lido"),
        [TOTAL_BANDA_LARGA]: csv(["Ano;Mês;Acessos", "2025;12;223", "2025;11;9", "2024;12;110"]),
      }),
      [URL_MOVEL]: zipSync({
        "Acessos_Telefonia_Movel_2021_2S_Colunas.csv": strToU8("antes de 2022: não deve ser lido"),
        "Acessos_Telefonia_Movel_2025_2S_Colunas.csv": MOVEL,
        [TOTAL_MOVEL]: csv(["Ano;Mês;Acessos", "2025;12;40"]),
        [TOTAL_MOVEL_PRE_POS]: csv([
          "Ano;Mês;Modalidade de Cobrança;Acessos",
          "2025;12;Pré-pago;60",
          "2025;12;Pós-pago;37",
        ]),
      }),
    };
    const lidos: string[] = [];
    const abrir = async (url: string) => {
      const zip = await abrirZipRemoto(url, { fetchImpl: servidorDeFaixas(zips[url]!) });
      return { ...zip, ler: (nome: string) => (lidos.push(nome), zip.ler(nome)) };
    };
    const lido = await extrair(abrir);
    expect(lidos).not.toContain("Acessos_Banda_Larga_Fixa_2025.csv");
    expect(lidos).not.toContain("Acessos_Telefonia_Movel_2021_2S_Colunas.csv");
    const pequeno = transformar(lido);
    expect(valor(pequeno, "anatel_banda_larga_acessos", 2025)?.valor).toBe(23);
    expect(valor(pequeno, "anatel_celular_5g", 2025)?.valor).toBe(40);
  });

  it("gera um lote aceito pela função real de ingestão, de forma idempotente", async () => {
    const { carregar, db } = await criarBancoDeTeste();
    expect(await carregar(lote)).toMatchObject({ valores_alterados: 65 });
    expect(await carregar(lote)).toMatchObject({ valores_alterados: 0 });
    const { rows } = await db.query<{ valor: string; eixo: string }>(
      `select valor::text, eixo::text from public.v_indicadores_recentes
       where indicador_codigo = 'anatel_banda_larga_acessos' and territorio_codigo = '2203909'`,
    );
    expect(rows).toEqual([{ valor: "19061", eixo: "conectividade" }]);
  }, 60_000);
});
