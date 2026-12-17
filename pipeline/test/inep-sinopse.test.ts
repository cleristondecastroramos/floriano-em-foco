// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";

import { criarBancoDeTeste } from "../../src/test/banco-de-teste";
import { extrair, transformar, urlDoAno, type Bruto } from "../fontes/inep-sinopse.ts";
import { abrirXlsx } from "../xlsx.ts";

// Cabeçalho e linha de Floriano lidos do arquivo real da Sinopse 2025 (16/12/2026).
const bruto = JSON.parse(
  readFileSync(join(__dirname, "fixtures", "inep-sinopse-2025.json"), "utf8"),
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

  it("extrai do zip oficial só o cabeçalho e a linha de Floriano", async () => {
    const textos = [
      "1.1 – Número de Matrículas da Educação Básica, por Etapa de Ensino - 2025",
      "3.1 – Número de Estabelecimentos da Educação Básica, por Etapa de Ensino - 2025",
      "Código do Município",
      "Total",
      "Educação Infantil4",
      "Ensino Fundamental5",
      "Ensino Médio8",
      "Floriano",
      "2203909",
      "Teresina",
      "2211001",
    ];
    const planilha = (titulo: number, base: number) =>
      `<row r="4">${s("A4", titulo)}</row>` +
      `<row r="6">${s("D6", 2)}</row><row r="7">${s("E7", 3)}</row>` +
      `<row r="8">${s("F8", 4)}${s("I8", 5)}${s("L8", 6)}</row>` +
      `<row r="10">${s("F10", 3)}${s("I10", 3)}${s("L10", 3)}</row>` +
      `<row r="700">${s("C700", 9)}${s("D700", 10)}${n("E700", 1)}</row>` +
      `<row r="775">${s("C775", 7)}${s("D775", 8)}${n("E775", base)}${n("F775", base + 1)}` +
      `${n("I775", base + 2)}${n("L775", base + 3)}</row>`;
    const pasta = xlsx(
      {
        "Educação Básica 1.1": planilha(0, 100),
        "Educação Básica 3.1": planilha(1, 10),
      },
      textos,
    );
    const zip = zipSync({ "Sinopse/x.xlsx": pasta, "Sinopse/x.ods": strToU8("ods") });
    const urls: string[] = [];
    const r = await extrair({
      baixar: async (url) => {
        urls.push(url);
        return zip;
      },
    });
    expect(urls).toEqual([urlDoAno(2025)]);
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
  }, 60_000);
});
