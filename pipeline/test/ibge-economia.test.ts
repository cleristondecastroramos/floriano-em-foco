// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { criarBancoDeTeste } from "../../src/test/banco-de-teste";
import * as cempre from "../fontes/ibge-cempre.ts";
import * as pam from "../fontes/ibge-pam.ts";
import * as pib from "../fontes/ibge-pib-municipios.ts";
import * as ppm from "../fontes/ibge-ppm.ts";
import { serieSidra, urlSidra, valoresDaSerie, type RespostaSidra } from "../fontes/sidra.ts";

// Respostas reais da API de agregados do IBGE para Floriano, gravadas em 17/12/2026.
const fixture = (nome: string): Record<string, RespostaSidra> =>
  JSON.parse(readFileSync(join(__dirname, "fixtures", `${nome}.json`), "utf8"));

const fontes = [
  { nome: "ibge-pib-municipios", modulo: pib, valores: 102, indicadores: 5 },
  { nome: "ibge-cempre", modulo: cempre, valores: 12, indicadores: 4 },
  { nome: "ibge-pam", modulo: pam, valores: 24, indicadores: 1 },
  { nome: "ibge-ppm", modulo: ppm, valores: 144, indicadores: 6 },
] as const;

const serie = (lote: ReturnType<typeof pib.transformar>, codigo: string) =>
  Object.fromEntries(
    lote.valores
      .filter((v) => v.indicador_codigo === codigo)
      .map((v) => [v.periodo.slice(0, 4), v.valor]),
  );

describe("IBGE — economia e trabalho (SIDRA)", () => {
  it.each(fontes)("$nome gera lote no eixo economia", ({ nome, modulo, valores, indicadores }) => {
    const lote = modulo.transformar(fixture(nome));
    expect(lote.fonte.codigo).toBe(modulo.CODIGO_FONTE);
    expect(lote.valores).toHaveLength(valores);
    expect(lote.indicadores).toHaveLength(indicadores);
    expect(lote.indicadores.every((i) => i.eixo === "economia")).toBe(true);
    expect(lote.valores.every((v) => v.territorio_codigo === "2203909")).toBe(true);
  });

  it("PIB em milhões de reais e setores só até 2021", () => {
    const lote = pib.transformar(fixture("ibge-pib-municipios"));
    expect(serie(lote, "ibge_pib")["2023"]).toBe(1693.508);
    expect(serie(lote, "ibge_pib")["2002"]).toBe(153.009);
    const servicos = serie(lote, "ibge_vab_servicos");
    expect(servicos["2021"]).toBe(65.89);
    // "..." do IBGE (não disponível) não vira linha nem zero.
    expect("2022" in servicos).toBe(false);
  });

  it("CEMPRE só de 2022 em diante", () => {
    const lote = cempre.transformar(fixture("ibge-cempre"));
    expect(serie(lote, "ibge_cempre_unidades_locais")).toEqual({
      "2022": 3045,
      "2023": 3208,
      "2024": 3270,
    });
    expect(serie(lote, "ibge_cempre_salario_medio")["2024"]).toBe(1.8);
  });

  it("PAM e PPM a partir de 2002, sem moedas antigas", () => {
    const lavouras = pam.transformar(fixture("ibge-pam"));
    expect(serie(lavouras, "ibge_pam_valor_lavouras")["2024"]).toBe(6.036);
    expect(lavouras.valores.some((v) => v.periodo < "2002")).toBe(false);
    const pecuaria = ppm.transformar(fixture("ibge-ppm"));
    expect(serie(pecuaria, "ibge_ppm_caprinos")["2025"]).toBe(19572);
    expect(serie(pecuaria, "ibge_ppm_valor_producao_animal")["2025"]).toBe(22.195);
  });

  it("lê símbolos do IBGE sem inventar números", () => {
    const valores = valoresDaSerie({ "2020": "X", "2021": "-", "2022": "...", "2023": ".." }, "x");
    expect(valores).toEqual([
      expect.objectContaining({ periodo: "2020-01-01", valor: null, situacao: "suprimido" }),
      expect.objectContaining({ periodo: "2021-01-01", valor: null, situacao: "indisponivel" }),
    ]);
  });

  it("recusa resposta sem a variável, sem a categoria ou de outro município", () => {
    const resposta = fixture("ibge-ppm")["rebanhos"]!;
    expect(() => serieSidra(resposta, 999)).toThrow(/variável 999/);
    expect(() => serieSidra(resposta, 105, 2675)).toThrow(/esperava 1 resultado/);
    const outro = structuredClone(resposta);
    outro[0]!.resultados[0]!.series[0]!.localidade.id = "2211001";
    expect(() => serieSidra(outro, 105, 2670)).toThrow(/só de Floriano/);
    const semDados = structuredClone(fixture("ibge-cempre"));
    for (const v of semDados["cempre"]!)
      for (const r of v.resultados)
        for (const s of r.series) for (const ano of Object.keys(s.serie)) s.serie[ano] = "...";
    expect(() => cempre.transformar(semDados)).toThrow(/nenhum valor/);
  });

  it("monta as consultas de Floriano na API de agregados", async () => {
    expect(urlSidra(ppm.CONSULTAS.rebanhos)).toBe(
      "https://servicodados.ibge.gov.br/api/v3/agregados/3939/periodos/all/variaveis/105" +
        "?localidades=N6[2203909]&classificacao=79[2670,2681,2677,32794,32796]",
    );
    const chamadas: string[] = [];
    const falso = (async (url: string) => {
      chamadas.push(url);
      return new Response("[]");
    }) as unknown as typeof fetch;
    await ppm.extrair(falso);
    expect(chamadas).toEqual([urlSidra(ppm.CONSULTAS.producao), urlSidra(ppm.CONSULTAS.rebanhos)]);
  });

  it("gera lotes aceitos pela função real de ingestão, de forma idempotente", async () => {
    const { carregar, db } = await criarBancoDeTeste();
    for (const { nome, modulo, valores } of fontes) {
      const lote = modulo.transformar(fixture(nome));
      expect(await carregar(lote)).toMatchObject({ valores_alterados: valores });
      expect(await carregar(lote)).toMatchObject({ valores_alterados: 0 });
    }
    const { rows } = await db.query<{ valor: string; eixo: string }>(
      `select valor::text, eixo::text from public.v_indicadores_recentes
       where indicador_codigo = 'ibge_pib' and territorio_codigo = '2203909'`,
    );
    expect(rows).toEqual([{ valor: "1693.508", eixo: "economia" }]);
  }, 60_000);
});
