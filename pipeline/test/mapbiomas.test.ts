// @vitest-environment node
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { criarBancoDeTeste } from "../../src/test/banco-de-teste";
import {
  AVISO_ULTIMO_ANO_PERDA,
  DESCRICAO_MOSAICO_DE_USOS,
  citacaoDoValor,
  citacaoMapbiomas,
} from "../../src/lib/mapbiomas";
import { fontes } from "../executar.ts";
import {
  CODIGO_FONTE,
  FONTE,
  INDICADORES_COBERTURA,
  colecaoDoArquivo,
  extrair,
  transformar,
  type Entrada,
} from "../fontes/mapbiomas.ts";
import { n, s, xlsx } from "./xlsx-de-teste.ts";

// Linhas de Floriano (código 2203909, Caatinga e Cerrado) das tabelas municipais reais da Coleção 11:
// cobertura (MAPBIOMAS_BRAZIL-COL.11-BIOME_STATE_MUNICIPALITY.xlsx, aba COVERAGE_11) e perda de
// vegetação nativa (MAPBIOMAS-BRAZIL-DEFORESTATION-ANNUAL-MUNICIPALITY-COLLECTION_11.xlsx, aba
// ANNUAL_DEFORESTATION), extraídas com extrair() em 18/12/2026.
const entrada = JSON.parse(
  readFileSync(join(__dirname, "fixtures", "mapbiomas.json"), "utf8"),
) as Entrada;

const lote = transformar(entrada);
const valor = (codigo: string, ano: number) =>
  lote.valores.find((v) => v.indicador_codigo === codigo && v.periodo === `${ano}-01-01`);

describe("MapBiomas — cobertura e perda de vegetação nativa", () => {
  it("lê 10 indicadores no eixo meio ambiente, de uma única coleção", () => {
    expect(lote.fonte.codigo).toBe(CODIGO_FONTE);
    expect(lote.indicadores).toHaveLength(10);
    expect(lote.indicadores.every((i) => i.eixo === "meio_ambiente" && i.unidade === "ha")).toBe(
      true,
    );
    // 9 indicadores de cobertura × 41 anos (1985–2025) + perda × 39 anos (1987–2025).
    expect(lote.valores).toHaveLength(9 * 41 + 39);
    expect(lote.valores.every((v) => v.observacao?.startsWith("Coleção 11 do MapBiomas"))).toBe(
      true,
    );
  });

  it("soma as linhas da Caatinga e do Cerrado de cada classe", () => {
    expect(valor("mapbiomas_formacao_savanica", 1985)?.valor).toBe(313629.77);
    expect(valor("mapbiomas_formacao_savanica", 2025)?.valor).toBe(280263.09);
    expect(valor("mapbiomas_pastagem", 2025)?.valor).toBe(21928.93);
    expect(valor("mapbiomas_area_urbanizada", 2025)?.valor).toBe(2235.76);
    expect(valor("mapbiomas_rio_lago", 2025)?.valor).toBe(744.63);
  });

  it("agrupa em vegetação nativa só as formações florestal, savânica e campestre", () => {
    for (const ano of [1985, 2000, 2025]) {
      const soma =
        valor("mapbiomas_formacao_florestal", ano)!.valor! +
        valor("mapbiomas_formacao_savanica", ano)!.valor! +
        valor("mapbiomas_formacao_campestre", ano)!.valor!;
      expect(valor("mapbiomas_vegetacao_nativa", ano)?.valor).toBeCloseTo(soma, 1);
    }
    const nativa = INDICADORES_COBERTURA.find((i) => i.codigo === "mapbiomas_vegetacao_nativa");
    expect(nativa?.classes).toEqual([3, 4, 12]);
    expect(nativa?.como_ler).toContain("“Formação florestal”");
  });

  it("mantém o mosaico de usos à parte, sem somar a pasto ou agricultura", () => {
    const mosaico = INDICADORES_COBERTURA.find((i) => i.codigo === "mapbiomas_mosaico_de_usos");
    expect(mosaico?.classes).toEqual([21]);
    for (const ind of INDICADORES_COBERTURA.filter((i) => i !== mosaico)) {
      expect(ind.classes).not.toContain(21);
    }
    expect(valor("mapbiomas_mosaico_de_usos", 2025)?.valor).toBe(18064.32);
    expect(DESCRICAO_MOSAICO_DE_USOS).toContain(
      "áreas de uso agropecuário onde não foi possível distinguir entre pastagem e agricultura",
    );
  });

  it("soma na agricultura todas as subclasses presentes (soja e outras lavouras temporárias)", () => {
    expect(valor("mapbiomas_agricultura", 1985)?.valor).toBe(0);
    expect(valor("mapbiomas_agricultura", 2025)?.valor).toBe(164.39);
  });

  it("soma a perda de vegetação primária e secundária, de 1987 a 2025", () => {
    expect(valor("mapbiomas_perda_vegetacao_nativa", 1986)).toBeUndefined();
    expect(valor("mapbiomas_perda_vegetacao_nativa", 1987)?.valor).toBe(997.72);
    expect(valor("mapbiomas_perda_vegetacao_nativa", 2025)?.valor).toBe(16036.29);
  });

  it("marca o último ano com o aviso da nota metodológica", () => {
    expect(valor("mapbiomas_perda_vegetacao_nativa", 2025)?.observacao).toContain(
      "Último ano da série: sem o ano seguinte para confirmar a perda",
    );
    expect(valor("mapbiomas_perda_vegetacao_nativa", 2024)?.observacao).toBe(
      "Coleção 11 do MapBiomas, acesso em 18/12/2026.",
    );
    expect(valor("mapbiomas_pastagem", 2025)?.observacao).toContain(
      "pode ser revisto em coleções futuras",
    );
    const perda = lote.indicadores.find((i) => i.codigo === "mapbiomas_perda_vegetacao_nativa");
    expect(perda?.limitacoes).toContain(AVISO_ULTIMO_ANO_PERDA);
    expect(perda?.limitacoes).toContain("fase futura");
  });

  it("monta a citação exigida com a coleção e a data de acesso", () => {
    const citacao = citacaoMapbiomas(valor("mapbiomas_pastagem", 2000)?.observacao);
    expect(citacao).toBe(
      "Projeto MapBiomas – Coleção 11 da Série Anual de Mapas de Cobertura e Uso da Terra do Brasil, acessado em 18/12/2026 através do link: https://brasil.mapbiomas.org/downloads/estatisticas/",
    );
    expect(citacaoDoValor("mapbiomas", "Coleção 11 do MapBiomas, acesso em 18/12/2026.")).toBe(
      citacao,
    );
    expect(citacaoDoValor("inpe_queimadas", "Coleção 11 do MapBiomas, acesso em 18/12/2026.")).toBe(
      null,
    );
    expect(citacaoMapbiomas("outra observação")).toBeNull();
    expect(FONTE.licenca).toContain("CC BY 4.0");
  });

  it("recusa misturar coleções", () => {
    const misturada = structuredClone(entrada);
    misturada.perda.linhas[0]!["COLLECTION"] = "10";
    expect(() => transformar(misturada)).toThrow(/coleção 10, diferente da cobertura \(11\)/);
    expect(() => transformar({ ...entrada, colecao: "12" })).toThrow(/coleção 12 não conferida/);
    expect(colecaoDoArquivo("MAPBIOMAS_BRAZIL-COL.11-BIOME_STATE_MUNICIPALITY.xlsx")).toBe("11");
    expect(colecaoDoArquivo("MAPBIOMAS_BRAZIL-COL.10.1-BIOME.xlsx")).toBe("10.1");
  });

  it("recusa classe fora da legenda e área total que muda entre os anos", () => {
    const estranha = structuredClone(entrada);
    estranha.cobertura.linhas[0]!["class"] = "999";
    expect(() => transformar(estranha)).toThrow(/classe 999 fora da legenda/);
    const faltando = structuredClone(entrada);
    faltando.cobertura.linhas.pop();
    expect(() => transformar(faltando)).toThrow(/área total de Floriano varia/);
  });

  it("só roda quando pedida pelo nome e explica quais arquivos faltam", async () => {
    expect(fontes.find((f) => f.CODIGO_FONTE === CODIGO_FONTE)?.SOB_PEDIDO).toBe(true);
    await expect(extrair({})).rejects.toThrow(/MAPBIOMAS_COBERTURA/);
  });

  it("extrai só as linhas de Floriano de um .xlsx com o código como texto compartilhado", async () => {
    // Planilha mínima no formato da COVERAGE_11 e da ANNUAL_DEFORESTATION, com uma linha de
    // Floriano e uma de outro município.
    const pasta = (aba: string, colunas: string[], linhas: (string | number)[][]) => {
      const textos: string[] = [];
      const t = (texto: string) => {
        if (!textos.includes(texto)) textos.push(texto);
        return textos.indexOf(texto);
      };
      const letra = (i: number) => String.fromCharCode(65 + i);
      const xml = [colunas, ...linhas]
        .map(
          (l, r) =>
            `<row r="${r + 1}">${l
              .map((c, i) =>
                typeof c === "number"
                  ? n(`${letra(i)}${r + 1}`, c)
                  : s(`${letra(i)}${r + 1}`, t(c)),
              )
              .join("")}</row>`,
        )
        .join("");
      return xlsx({ README: "", [aba]: xml }, textos);
    };
    const pasta1 = mkdtempSync(join(tmpdir(), "mapbiomas-"));
    const cob = join(pasta1, "MAPBIOMAS_BRAZIL-COL.11-BIOME_STATE_MUNICIPALITY.xlsx");
    const perda = join(pasta1, "perda.xlsx");
    writeFileSync(
      cob,
      pasta(
        "COVERAGE_11",
        ["geocode", "class", "y1985"],
        [
          ["2203909", 4, 10.5],
          ["2203908", 4, 99],
        ],
      ),
    );
    writeFileSync(
      perda,
      pasta(
        "ANNUAL_DEFORESTATION",
        ["GEOCODE", "COLLECTION", "TRANSITION_CLASS_ID", "y2025"],
        [
          ["2203909", "11", 4, 7],
          ["2203908", "11", 4, 8],
        ],
      ),
    );
    const e = await extrair({
      MAPBIOMAS_COBERTURA: cob,
      MAPBIOMAS_PERDA: perda,
      MAPBIOMAS_ACESSO: "2026-12-18",
    });
    expect(e).toEqual({
      acesso: "2026-12-18",
      colecao: "11",
      cobertura: {
        arquivo: "MAPBIOMAS_BRAZIL-COL.11-BIOME_STATE_MUNICIPALITY.xlsx",
        linhas: [{ geocode: "2203909", class: "4", y1985: "10.5" }],
      },
      perda: {
        arquivo: "perda.xlsx",
        linhas: [{ GEOCODE: "2203909", COLLECTION: "11", TRANSITION_CLASS_ID: "4", y2025: "7" }],
      },
    });
  });

  it("gera um lote aceito pela função real de ingestão, de forma idempotente", async () => {
    const { carregar, db } = await criarBancoDeTeste();
    expect(await carregar(lote)).toMatchObject({ valores_alterados: 408 });
    expect(await carregar(lote)).toMatchObject({ valores_alterados: 0 });
    const { rows } = await db.query<{ valor: string; eixo: string; periodo: string }>(
      `select valor::text, eixo::text, periodo::text from public.v_indicadores_recentes
       where indicador_codigo = 'mapbiomas_perda_vegetacao_nativa' and territorio_codigo = '2203909'`,
    );
    expect(rows).toEqual([{ valor: "16036.29", eixo: "meio_ambiente", periodo: "2025-01-01" }]);
  }, 60_000);
});
