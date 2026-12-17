// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { criarBancoDeTeste } from "../../src/test/banco-de-teste";
import {
  CODIGO_FONTE,
  CODIGO_INDICADOR,
  extrair,
  lerCelula,
  transformar,
  URL_API,
} from "../fontes/ibge-populacao.ts";

// Resposta real da API do IBGE, gravada em 16/12/2026.
const resposta: unknown = JSON.parse(
  readFileSync(join(__dirname, "fixtures", "ibge-6579.json"), "utf8"),
);

describe("IBGE — estimativas de população", () => {
  it("transforma a resposta em lote com Floriano, Piauí e Brasil", () => {
    const lote = transformar(resposta);
    expect(lote.fonte.codigo).toBe(CODIGO_FONTE);
    expect(lote.valores).toHaveLength(22 * 3);
    expect(new Set(lote.valores.map((v) => v.territorio_codigo))).toEqual(
      new Set(["2203909", "22", "1"]),
    );
    expect(lote.valores).toContainEqual({
      indicador_codigo: CODIGO_INDICADOR,
      territorio_codigo: "2203909",
      periodo: "2026-01-01",
      valor: 64614,
      situacao: "ok",
      observacao: null,
    });
    // Anos sem estimativa não são inventados.
    expect(lote.valores.some((v) => v.periodo === "2010-01-01")).toBe(false);
  });

  it("marca símbolos do IBGE sem transformá-los em zero", () => {
    expect(lerCelula("64614")).toEqual({ valor: 64614, situacao: "ok", observacao: null });
    expect(lerCelula("X")).toMatchObject({ valor: null, situacao: "suprimido" });
    expect(lerCelula("...")).toMatchObject({ valor: null, situacao: "indisponivel" });
    expect(lerCelula("-")).toMatchObject({ valor: null, situacao: "indisponivel" });
  });

  it("recusa resposta sem Floriano ou com formato inesperado", () => {
    const semFloriano = structuredClone(resposta) as [
      { resultados: [{ series: { localidade: { id: string } }[] }] },
    ];
    semFloriano[0].resultados[0].series = semFloriano[0].resultados[0].series.filter(
      (s) => s.localidade.id !== "2203909",
    );
    expect(() => transformar(semFloriano)).toThrow(/Floriano/);
    expect(() => transformar({ erro: "x" })).toThrow();
  });

  it("consulta a tabela 6579 para os três territórios", async () => {
    let chamada = "";
    const falso = (async (url: string) => {
      chamada = url;
      return new Response(JSON.stringify(resposta));
    }) as unknown as typeof fetch;
    await expect(extrair(falso)).resolves.toEqual(resposta);
    expect(chamada).toBe(URL_API);
    expect(URL_API).toContain("agregados/6579/periodos/all/variaveis/9324");
    expect(URL_API).toContain("N6[2203909]|N3[22]|N1[all]");
  });

  it("gera um lote aceito pela função real de ingestão, de forma idempotente", async () => {
    const { carregar, db } = await criarBancoDeTeste();
    const lote = transformar(resposta);
    expect(await carregar(lote)).toMatchObject({ valores_recebidos: 66, valores_alterados: 66 });
    expect(await carregar(lote)).toMatchObject({ valores_recebidos: 66, valores_alterados: 0 });
    const { rows } = await db.query<{ valor: string; periodo: string }>(
      `select valor::text, periodo::text from public.v_indicadores_recentes
       where indicador_codigo = $1 and territorio_codigo = '2203909'`,
      [CODIGO_INDICADOR],
    );
    expect(rows).toEqual([{ valor: "64614", periodo: "2026-01-01" }]);
  }, 60_000);
});
