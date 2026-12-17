// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";

import { criarBancoDeTeste } from "../../src/test/banco-de-teste";
import {
  ANOS,
  anosDaExecucao,
  extrair,
  transformar,
  urlDoAno,
  type Bruto,
} from "../fontes/inep-sinopse.ts";
import { abrirXlsx } from "../xlsx.ts";

// Cabeçalho e linha de Floriano lidos do arquivo real da Sinopse 2025 (16/12/2026).
const bruto = JSON.parse(
  readFileSync(join(__dirname, "fixtures", "inep-sinopse-2025.json"), "utf8"),
) as Bruto;
// Idem para 2019 a 2024, lidos dos arquivos oficiais em 17/12/2026. Há dois leiautes de
// cabeçalho: 2019 a 2021 (subtotais na linha 9) e 2022 em diante (linha 10).
const historico = JSON.parse(
  readFileSync(join(__dirname, "fixtures", "inep-sinopse-2019-2024.json"), "utf8"),
) as Bruto;

/** Monta um .xlsx mínimo com uma planilha por nome. */
function xlsx(planilhas: Record<string, string>, compartilhadas: string[]): Uint8Array {
  const nomes = Object.keys(planilhas);
  const arquivos: Record<string, Uint8Array> = {
    "xl/workbook.xml": strToU8(
      `<workbook xmlns:r="r"><sheets>${nomes
        .map((n, i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
        .join("")}</sheets></workbook>`,
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      `<Relationships>${nomes
        .map((_, i) => `<Relationship Id="rId${i + 1}" Target="worksheets/sheet${i + 1}.xml"/>`)
        .join("")}</Relationships>`,
    ),
    "xl/sharedStrings.xml": strToU8(
      `<sst>${compartilhadas.map((s) => `<si><t>${s}</t></si>`).join("")}</sst>`,
    ),
  };
  nomes.forEach((n, i) => {
    arquivos[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(
      `<worksheet><sheetData>${planilhas[n]}</sheetData></worksheet>`,
    );
  });
  return zipSync(arquivos);
}

const s = (ref: string, i: number) => `<c r="${ref}" t="s"><v>${i}</v></c>`;
const n = (ref: string, v: number) => `<c r="${ref}"><v>${v}</v></c>`;

describe("leitor de xlsx", () => {
  it("lê textos compartilhados, inline, números e entidades", () => {
    const pasta = abrirXlsx(
      xlsx(
        {
          "Educa&#231;&#227;o B&#225;sica 1.1": `<row r="1">${s("A1", 0)}<c r="B1" t="inlineStr"><is><t>R&amp;D</t></is></c>${n("C1", 42)}<c r="D1" s="3"/></row>`,
        },
        ["Município"],
      ),
    );
    expect(pasta.planilhas).toEqual(["Educação Básica 1.1"]);
    expect(pasta.lerPlanilha("Educação Básica 1.1")).toEqual([
      { numero: 1, celulas: { A: "Município", B: "R&D", C: "42" } },
    ]);
    expect(() => pasta.lerPlanilha("outra")).toThrow(/não encontrada/);
  });
});

describe("INEP — Sinopse Estatística", () => {
  it("transforma matrículas e escolas de Floriano", () => {
    const lote = transformar(bruto);
    const valor = (c: string) => lote.valores.find((v) => v.indicador_codigo === c)?.valor;
    expect(valor("inep_matriculas_educacao_basica")).toBe(15635);
    expect(valor("inep_matriculas_educacao_infantil")).toBe(2670);
    expect(valor("inep_matriculas_ensino_fundamental")).toBe(7923);
    expect(valor("inep_matriculas_ensino_medio")).toBe(2900);
    expect(valor("inep_escolas_educacao_basica")).toBe(74);
    expect(new Set(lote.valores.map((v) => v.periodo))).toEqual(new Set(["2025-01-01"]));
  });

  it("transforma a série 2019 a 2024, nos dois leiautes de cabeçalho", () => {
    const lote = transformar(historico);
    const serie = (c: string) =>
      lote.valores
        .filter((v) => v.indicador_codigo === c)
        .map((v) => [v.periodo.slice(0, 4), v.valor]);
    expect(serie("inep_matriculas_educacao_basica")).toEqual([
      ["2019", 17589],
      ["2020", 16572],
      ["2021", 15797],
      ["2022", 16455],
      ["2023", 16039],
      ["2024", 15834],
    ]);
    expect(serie("inep_escolas_educacao_basica")).toEqual([
      ["2019", 82],
      ["2020", 81],
      ["2021", 82],
      ["2022", 82],
      ["2023", 79],
      ["2024", 77],
    ]);
    expect(serie("inep_matriculas_ensino_medio").at(0)).toEqual(["2019", 3105]);
    expect(lote.valores.every((v) => v.situacao === "ok")).toBe(true);
  });

  it("confere o cabeçalho do leiaute de cada ano", () => {
    // 2019 a 2021: a tabela 3.1 tem o "Total" em E8; ler E7 seria o leiaute errado.
    const antigo = structuredClone(historico);
    const escolas2019 = antigo.anos.find((a) => a.ano === 2019)!.escolas.cabecalho;
    expect(escolas2019).toMatchObject({ E8: "Total1-3", F9: "Total4" });
    escolas2019["E8"] = "Etapa de Ensino";
    expect(() => transformar(antigo)).toThrow(/Sinopse 2019 mudou: Educação Básica 3.1 E8/);

    // Um cabeçalho de 2022 em diante gravado com as células do leiaute antigo falha.
    const trocado = structuredClone(historico);
    const a2022 = trocado.anos.find((a) => a.ano === 2022)!;
    a2022.matriculas.cabecalho = trocado.anos.find((a) => a.ano === 2021)!.matriculas.cabecalho;
    expect(() => transformar(trocado)).toThrow(/Sinopse 2022 mudou: Educação Básica 1.1 F10/);
  });

  it("baixa todos os anos conferidos ou só os pedidos em INEP_ANOS", () => {
    expect(ANOS).toEqual([2019, 2020, 2021, 2022, 2023, 2024, 2025]);
    expect(anosDaExecucao(undefined)).toEqual(ANOS);
    expect(anosDaExecucao("")).toEqual(ANOS);
    expect(anosDaExecucao(" 2025, 2019,2025 ")).toEqual([2019, 2025]);
    expect(() => anosDaExecucao("2018")).toThrow(/INEP_ANOS inválido/);
    expect(() => anosDaExecucao("2025,abc")).toThrow(/INEP_ANOS inválido/);
    expect(urlDoAno(2019)).toMatch(/sinopse_estatistica_educacao_basica_2019\.zip$/);
    expect(urlDoAno(2021)).toMatch(/sinopses_estatisticas_censo_escolar_2021\.zip$/);
    expect(() => urlDoAno(2018)).toThrow(/não conferido/);
  });

  it("falha se o leiaute mudar, em vez de ler a coluna errada", () => {
    const mudado = structuredClone(bruto);
    mudado.anos[0]!.matriculas.cabecalho["I8"] = "Ensino Médio8";
    expect(() => transformar(mudado)).toThrow(/leiaute da Sinopse 2025 mudou/);
  });

  it("marca célula não numérica como indisponível, nunca zero", () => {
    const sinal = structuredClone(bruto);
    sinal.anos[0]!.escolas.floriano["E"] = "-";
    const v = transformar(sinal).valores.find(
      (x) => x.indicador_codigo === "inep_escolas_educacao_basica",
    );
    expect(v).toMatchObject({ valor: null, situacao: "indisponivel" });
  });

  it.each([
    { ano: 2025, total: { matriculas: "E7", escolas: "E7" }, subtotais: 10 },
    { ano: 2019, total: { matriculas: "E7", escolas: "E8" }, subtotais: 9 },
  ])("extrai do zip oficial de $ano só o cabeçalho e a linha de Floriano", async (caso) => {
    const { ano, subtotais: k } = caso;
    const textos = [
      `1.1 – Número de Matrículas da Educação Básica, por Etapa de Ensino - ${ano}`,
      `3.1 – Número de Estabelecimentos da Educação Básica, por Etapa de Ensino - ${ano}`,
      "Código do Município",
      "Total1-4",
      "Educação Infantil4",
      "Ensino Fundamental5",
      "Ensino Médio8",
      "Floriano",
      "2203909",
      "Teresina",
      "2211001",
    ];
    // O "Total" geral fica em E7 ou E8; células de uma mesma linha vão em ordem de coluna.
    const planilha = (titulo: number, base: number, total: string) =>
      `<row r="4">${s("A4", titulo)}</row>` +
      `<row r="6">${s("D6", 2)}</row>` +
      (total === "E7" ? `<row r="7">${s("E7", 3)}</row>` : "") +
      `<row r="8">${total === "E8" ? s("E8", 3) : ""}${s("F8", 4)}${s("I8", 5)}${s("L8", 6)}</row>` +
      `<row r="${k}">${s(`F${k}`, 3)}${s(`I${k}`, 3)}${s(`L${k}`, 3)}</row>` +
      `<row r="700">${s("C700", 9)}${s("D700", 10)}${n("E700", 1)}</row>` +
      `<row r="775">${s("C775", 7)}${s("D775", 8)}${n("E775", base)}${n("F775", base + 1)}` +
      `${n("I775", base + 2)}${n("L775", base + 3)}</row>`;
    const pasta = xlsx(
      {
        "Educação Básica 1.1": planilha(0, 100, caso.total.matriculas),
        "Educação Básica 3.1": planilha(1, 10, caso.total.escolas),
      },
      textos,
    );
    const zip = zipSync({ "Sinopse/x.xlsx": pasta, "Sinopse/x.ods": strToU8("ods") });
    const urls: string[] = [];
    const r = await extrair({
      anos: [ano],
      baixar: async (url) => {
        urls.push(url);
        return zip;
      },
    });
    expect(urls).toEqual([urlDoAno(ano)]);
    expect(r.anos[0]!.matriculas.floriano).toEqual({
      C: "Floriano",
      D: "2203909",
      E: "100",
      F: "101",
      I: "102",
      L: "103",
    });
    expect(transformar(r).valores).toHaveLength(5);
  });

  it("gera lote aceito pela função real de ingestão", async () => {
    const { carregar } = await criarBancoDeTeste();
    expect(await carregar(transformar(bruto))).toMatchObject({ valores_alterados: 5 });
    expect(await carregar(transformar(bruto))).toMatchObject({ valores_alterados: 0 });
    // Carregar a série histórica depois não altera nem apaga o ano já gravado.
    expect(await carregar(transformar(historico))).toMatchObject({ valores_alterados: 30 });
    expect(await carregar(transformar(bruto))).toMatchObject({ valores_alterados: 0 });
  }, 60_000);
});
