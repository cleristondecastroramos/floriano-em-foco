// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { criarBancoDeTeste } from "../../src/test/banco-de-teste";
import {
  CODIGO_FONTE,
  FONTE,
  PRIMEIRO_ANO_DCA,
  extrair,
  transformar,
  urlDca,
  urlRreo,
  type Entrada,
} from "../fontes/tesouro-siconfi.ts";

// Respostas reais da API do Siconfi para Floriano, gravadas em 17/12/2026: DCA 2015–2026
// (Anexo I-E) e RREO do 6º bimestre 2023–2026 (Anexo 14), só com as linhas usadas.
const entrada = JSON.parse(
  readFileSync(join(__dirname, "fixtures", "tesouro-siconfi.json"), "utf8"),
) as Entrada;
const copia = () => structuredClone(entrada);

const serie = (lote: ReturnType<typeof transformar>, codigo: string) =>
  Object.fromEntries(
    lote.valores
      .filter((v) => v.indicador_codigo === codigo)
      .map((v) => [v.periodo.slice(0, 4), v.valor]),
  );

describe("Tesouro Nacional — Siconfi", () => {
  const lote = transformar(entrada);

  it("registra a fonte com a licença ODbL", () => {
    expect(lote.fonte.codigo).toBe(CODIGO_FONTE);
    expect(FONTE.licenca).toMatch(/^ODbL/);
    expect(lote.valores.every((v) => v.observacao?.includes("licença ODbL"))).toBe(true);
  });

  it("calcula o gasto por função em milhões e a parte da despesa total", () => {
    expect(serie(lote, "tesouro_despesa_total")["2024"]).toBe(296.23);
    expect(serie(lote, "tesouro_despesa_saude")["2024"]).toBe(97.59);
    // 97.589.499,52 ÷ 296.232.092,09 = 32,94%
    expect(serie(lote, "tesouro_despesa_saude_participacao")["2024"]).toBe(32.9);
    expect(serie(lote, "tesouro_despesa_educacao_participacao")["2025"]).toBe(30.4);
    expect(serie(lote, "tesouro_despesa_assistencia")["2015"]).toBe(2.15);
    expect(Object.keys(serie(lote, "tesouro_despesa_total"))).toHaveLength(11);
  });

  it("aceita o rótulo antigo do total (com parênteses, até 2016)", () => {
    expect(serie(lote, "tesouro_despesa_total")["2015"]).toBe(101.26);
  });

  it("lê os percentuais mínimos com o mínimo legal de cada ano", () => {
    expect(serie(lote, "tesouro_minimo_saude")).toEqual({
      "2023": 18.6,
      "2024": 18.8,
      "2025": 20.4,
    });
    expect(serie(lote, "tesouro_minimo_educacao")["2024"]).toBe(26.63);
    expect(serie(lote, "tesouro_fundeb_remuneracao")["2025"]).toBe(86.38);
    const educacao = lote.valores.find(
      (v) => v.indicador_codigo === "tesouro_minimo_educacao" && v.periodo === "2024-01-01",
    );
    expect(educacao?.observacao).toMatch(
      /^Mínimo legal: 25% \(Constituição Federal, art\. 212\)\./,
    );
  });

  it("usa o mínimo da lei, não o número digitado no relatório", () => {
    // Em 2025 o relatório de Floriano traz o mínimo da educação como 0,25 em vez de 25.
    const ehMinimo = (i: { cod_conta: string; coluna: string }) =>
      i.cod_conta.startsWith("MinimoAnualDasReceitasDeImpostos") &&
      i.coluna === "% Mínimo a Aplicar no Exercício";
    expect(entrada.rreo["2025"]!.find(ehMinimo)?.valor).toBe(0.25);
    const v2025 = lote.valores.find(
      (v) => v.indicador_codigo === "tesouro_minimo_educacao" && v.periodo === "2025-01-01",
    );
    expect(v2025?.observacao).toMatch(/^Mínimo legal: 25% /);
    const outro = copia();
    outro.rreo["2024"]!.find(ehMinimo)!.valor = 30;
    expect(() => transformar(outro)).toThrow(/difere do mínimo legal/);
  });

  it("põe cada indicador na aba da sua área", () => {
    const eixo = (codigo: string) => lote.indicadores.find((i) => i.codigo === codigo)?.eixo;
    expect(eixo("tesouro_despesa_total")).toBe("contexto");
    expect(eixo("tesouro_despesa_saude_participacao")).toBe("saude");
    expect(eixo("tesouro_fundeb_remuneracao")).toBe("educacao");
    expect(eixo("tesouro_despesa_assistencia")).toBe("assistencia_social");
  });

  it("ignora exercícios ainda não entregues, sem inventar valores", () => {
    expect(entrada.dca["2026"]).toEqual([]);
    expect(lote.valores.some((v) => v.periodo === "2026-01-01")).toBe(false);
  });

  it("recusa resposta sem a despesa total, sem uma função ou de outro município", () => {
    const semTotal = copia();
    semTotal.dca["2024"] = semTotal.dca["2024"]!.filter((i) => !i.conta.includes("Exceto"));
    expect(() => transformar(semTotal)).toThrow(/despesa liquidada total/);
    const semSaude = copia();
    semSaude.dca["2024"] = semSaude.dca["2024"]!.filter((i) => i.conta !== "10 - Saúde");
    expect(() => transformar(semSaude)).toThrow(/10 - Saúde/);
    const outro = copia();
    outro.dca["2024"]![0]!.cod_ibge = 2211001;
    expect(() => transformar(outro)).toThrow(/outro ente/);
    expect(() => transformar({ dca: {}, rreo: {} })).toThrow(/nenhum exercício/);
  });

  it("consulta os anexos certos de Floriano, ano a ano", async () => {
    const chamadas: string[] = [];
    const falso = (async (url: string) => {
      chamadas.push(url);
      return new Response(JSON.stringify({ items: [], hasMore: false }));
    }) as unknown as typeof fetch;
    const r = await extrair(falso);
    expect(Object.keys(r.dca)[0]).toBe(String(PRIMEIRO_ANO_DCA));
    expect(chamadas[0]).toBe(urlDca(PRIMEIRO_ANO_DCA));
    expect(urlDca(2024)).toContain("id_ente=2203909&no_anexo=DCA-Anexo%20I-E");
    expect(urlRreo(2024)).toContain("nr_periodo=6&co_tipo_demonstrativo=RREO");
    expect(urlRreo(2024)).toContain("no_anexo=RREO-Anexo%2014&id_ente=2203909");
  });

  it("gera um lote aceito pela função real de ingestão, de forma idempotente", async () => {
    const { carregar, db } = await criarBancoDeTeste();
    const total = lote.valores.length;
    expect(await carregar(lote)).toMatchObject({
      valores_recebidos: total,
      valores_alterados: total,
    });
    expect(await carregar(lote)).toMatchObject({ valores_alterados: 0 });
    const { rows } = await db.query<{ valor: string; eixo: string }>(
      `select valor::text, eixo::text from public.v_indicadores_recentes
       where indicador_codigo = 'tesouro_minimo_saude' and territorio_codigo = '2203909'`,
    );
    expect(rows).toEqual([{ valor: "20.4", eixo: "saude" }]);
  }, 60_000);
});
