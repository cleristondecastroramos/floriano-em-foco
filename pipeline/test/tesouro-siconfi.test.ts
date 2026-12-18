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

  it("lê o percentual mínimo da saúde com o mínimo legal", () => {
    expect(serie(lote, "tesouro_minimo_saude")).toEqual({
      "2023": 18.6,
      "2024": 18.8,
      "2025": 20.4,
    });
    const saude = lote.valores.find(
      (v) => v.indicador_codigo === "tesouro_minimo_saude" && v.periodo === "2024-01-01",
    );
    expect(saude?.observacao).toMatch(
      /^Mínimo legal: 15% \(Lei Complementar 141\/2012, art\. 7º\)\./,
    );
  });

  it("deixa os mínimos da educação para o SIOPE (fnde_siope)", () => {
    const codigos = lote.indicadores.map((i) => i.codigo);
    expect(codigos).not.toContain("tesouro_minimo_educacao");
    expect(codigos).not.toContain("tesouro_fundeb_remuneracao");
  });

  it("usa o mínimo da lei, não o número digitado no relatório", () => {
    const ehMinimo = (i: { cod_conta: string; coluna: string }) =>
      i.cod_conta.startsWith("AplicacaoTotalDasDespesasComAcoesEServicosPublicosDeSaude") &&
      i.coluna === "% Mínimo a Aplicar no Exercício";
    const fracao = copia();
    fracao.rreo["2024"]!.find(ehMinimo)!.valor = 0.15;
    expect(serie(transformar(fracao), "tesouro_minimo_saude")["2024"]).toBe(18.8);
    const outro = copia();
    outro.rreo["2024"]!.find(ehMinimo)!.valor = 30;
    expect(() => transformar(outro)).toThrow(/difere do mínimo legal/);
  });

  it("põe cada indicador na aba da sua área", () => {
    const eixo = (codigo: string) => lote.indicadores.find((i) => i.codigo === codigo)?.eixo;
    expect(eixo("tesouro_despesa_total")).toBe("contexto");
    expect(eixo("tesouro_despesa_saude_participacao")).toBe("saude");
    expect(eixo("tesouro_despesa_educacao")).toBe("educacao");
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
  it("a migração 20261226 tira do banco só os mínimos da educação do Siconfi", async () => {
    const { carregar, db } = await criarBancoDeTeste();
    // Lote como o Siconfi gerava antes: o mínimo da saúde e um da educação.
    const saude = lote.indicadores.find((i) => i.codigo === "tesouro_minimo_saude")!;
    const antigo = {
      ...lote,
      indicadores: [
        ...lote.indicadores,
        { ...saude, codigo: "tesouro_minimo_educacao", eixo: "educacao" as const },
      ],
      valores: [
        ...lote.valores,
        ...lote.valores
          .filter((v) => v.indicador_codigo === "tesouro_minimo_saude")
          .map((v) => ({ ...v, indicador_codigo: "tesouro_minimo_educacao" })),
      ],
    };
    await carregar(antigo);
    const sql = readFileSync(
      join(
        __dirname,
        "../../supabase/migrations/20261226120000_remove_minimos_educacao_siconfi.sql",
      ),
      "utf8",
    );
    const apagar = /delete from public\.indicadores[\s\S]*?;/.exec(sql)![0];
    await db.exec(apagar);
    const contar = async (codigo: string) =>
      (
        await db.query<{ n: number }>(
          "select count(*)::int as n from public.valores where indicador_codigo = $1",
          [codigo],
        )
      ).rows[0]!.n;
    expect(await contar("tesouro_minimo_educacao")).toBe(0);
    expect(await contar("tesouro_minimo_saude")).toBe(3);
    const { rows } = await db.query(
      "select 1 from public.indicadores where codigo = 'tesouro_minimo_educacao'",
    );
    expect(rows).toEqual([]);
  }, 60_000);
});
