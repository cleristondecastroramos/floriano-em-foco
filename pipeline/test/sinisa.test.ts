// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";

import { criarBancoDeTeste } from "../../src/test/banco-de-teste";
import {
  ARQUIVOS,
  CODIGO_FONTE,
  FONTE,
  extrair,
  lerCelula,
  linhasDaAba,
  transformar,
  type Entrada,
} from "../fontes/sinisa.ts";

// Linha de códigos e linha de Floriano das planilhas reais do SINISA (água e esgoto, referência
// 2023; resíduos sólidos, referência 2024), extraídas em 17/12/2026.
const entrada = JSON.parse(
  readFileSync(join(__dirname, "fixtures", "sinisa.json"), "utf8"),
) as Entrada;

const valor = (lote: ReturnType<typeof transformar>, codigo: string) =>
  lote.valores.find((v) => v.indicador_codigo === codigo);

describe("SINISA — saneamento", () => {
  const lote = transformar(entrada);

  it("lê os 13 indicadores de Floriano no eixo saneamento", () => {
    expect(lote.fonte.codigo).toBe(CODIGO_FONTE);
    expect(lote.valores).toHaveLength(13);
    expect(lote.indicadores.every((i) => i.eixo === "saneamento")).toBe(true);
    expect(valor(lote, "sinisa_agua_populacao_atendida")).toMatchObject({
      periodo: "2023-01-01",
      valor: 83.84,
      situacao: "ok",
    });
    expect(valor(lote, "sinisa_agua_perdas")?.valor).toBe(70.2);
    expect(valor(lote, "sinisa_agua_consumo_per_capita")?.valor).toBe(159.55);
    expect(valor(lote, "sinisa_esgoto_domicilios_tratamento")?.valor).toBe(16.97);
    expect(valor(lote, "sinisa_residuos_disposicao_inadequada")).toMatchObject({
      periodo: "2024-01-01",
      valor: 92.01,
    });
  });

  it("cita o SINISA, o ano e a licença CC BY-ND em cada valor", () => {
    expect(FONTE.licenca).toMatch(/BY-ND 3\.0/);
    expect(valor(lote, "sinisa_esgoto_populacao_atendida")?.observacao).toBe(
      "IES0001, SINISA ano de referência 2023 (Ministério das Cidades), CC BY-ND 3.0.",
    );
  });

  it("zero publicado continua zero; não calculado vira indisponível", () => {
    expect(valor(lote, "sinisa_residuos_coleta_seletiva")).toMatchObject({
      valor: 0,
      situacao: "ok",
    });
    expect(lerCelula("Não Calc.- Regra 2 Não Atend.")).toEqual({
      valor: null,
      situacao: "indisponivel",
      observacao: 'SINISA: "Não Calc.- Regra 2 Não Atend."',
    });
    expect(lerCelula(undefined)).toMatchObject({ valor: null, situacao: "indisponivel" });
    expect(lerCelula("159.55000000000001")).toMatchObject({ valor: 159.55, situacao: "ok" });
  });

  it("acha a coluna pelo código, não pela posição", () => {
    const trocada = structuredClone(entrada);
    const aba = trocada.agua.abas["Atendimento"]!;
    const colunaDe = (sigla: string) =>
      Object.entries(aba.codigos).find(([, v]) => v === sigla)![0];
    const [a, b] = [colunaDe("IAG0001"), colunaDe("IAG0002")];
    [aba.codigos[a], aba.codigos[b]] = [aba.codigos[b]!, aba.codigos[a]!];
    [aba.floriano[a], aba.floriano[b]] = [aba.floriano[b]!, aba.floriano[a]!];
    expect(valor(transformar(trocada), "sinisa_agua_populacao_atendida")?.valor).toBe(83.84);
  });

  it("recusa planilha sem o indicador ou sem Floriano", () => {
    const sem = structuredClone(entrada);
    const aba = sem.residuos.abas["Planilha_Indicadores_municipais"]!;
    for (const [col, v] of Object.entries(aba.codigos))
      if (v === "IRS3002") delete aba.codigos[col];
    expect(() => transformar(sem)).toThrow(/IRS3002/);
    const linhas = [
      { numero: 1, celulas: { A: "cod_IBGE", B: "IAG0001" } },
      { numero: 2, celulas: { A: "2211001", B: "50" } },
    ];
    expect(() => linhasDaAba(linhas, "teste")).toThrow(/Floriano/);
    expect(() => linhasDaAba([linhas[1]!], "teste")).toThrow(/códigos/);
  });

  it("baixa um zip por módulo e lê só a planilha de indicadores", async () => {
    const coluna = (j: number) => String.fromCharCode(65 + j);
    // Pasta .xlsx mínima, com uma planilha por aba: códigos na linha 1, Floriano na linha 3.
    const xlsx = (abas: Record<string, readonly string[]>) => {
      const nomes = Object.keys(abas);
      const arquivos: Record<string, Uint8Array> = {
        "xl/workbook.xml": strToU8(
          `<workbook><sheets>${nomes
            .map((n, i) => `<sheet name="${n}" r:id="rId${i + 1}"/>`)
            .join("")}</sheets></workbook>`,
        ),
        "xl/_rels/workbook.xml.rels": strToU8(
          `<Relationships>${nomes
            .map((_, i) => `<Relationship Id="rId${i + 1}" Target="worksheets/sheet${i + 1}.xml"/>`)
            .join("")}</Relationships>`,
        ),
      };
      nomes.forEach((nome, i) => {
        const linhas = [
          ["cod_IBGE", ...abas[nome]!],
          ["2211001", ...abas[nome]!.map(() => "1")],
          ["2203909", ...abas[nome]!.map(() => "12.5")],
        ];
        arquivos[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(
          `<worksheet><sheetData>${linhas
            .map(
              (l, r) =>
                `<row r="${r + 1}">${l
                  .map(
                    (v, c) => `<c r="${coluna(c)}${r + 1}" t="inlineStr"><is><t>${v}</t></is></c>`,
                  )
                  .join("")}</row>`,
            )
            .join("")}</sheetData></worksheet>`,
        );
      });
      return zipSync(arquivos);
    };
    const pedidos: string[] = [];
    const baixar = async (url: string) => {
      pedidos.push(url);
      const modulo = Object.values(ARQUIVOS).find((a) => a.url === url)!;
      return zipSync({
        "pasta/leia-me.txt": strToU8("outro arquivo do zip"),
        [`pasta/${modulo.arquivo}`]: xlsx(modulo.abas),
      });
    };
    const lido = await extrair(baixar);
    expect(pedidos).toEqual([ARQUIVOS.agua.url, ARQUIVOS.esgoto.url, ARQUIVOS.residuos.url]);
    const lote = transformar(lido);
    expect(lote.valores).toHaveLength(13);
    expect(lote.valores.every((v) => v.valor === 12.5)).toBe(true);
  });

  it("gera um lote aceito pela função real de ingestão, de forma idempotente", async () => {
    const { carregar, db } = await criarBancoDeTeste();
    expect(await carregar(lote)).toMatchObject({ valores_alterados: 13 });
    expect(await carregar(lote)).toMatchObject({ valores_alterados: 0 });
    const { rows } = await db.query<{ valor: string; eixo: string }>(
      `select valor::text, eixo::text from public.v_indicadores_recentes
       where indicador_codigo = 'sinisa_residuos_coleta_populacao' and territorio_codigo = '2203909'`,
    );
    expect(rows).toEqual([{ valor: "91.14", eixo: "saneamento" }]);
  }, 60_000);
});
