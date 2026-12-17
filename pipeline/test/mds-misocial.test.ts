// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { criarBancoDeTeste } from "../../src/test/banco-de-teste";
import { extrair, transformar, URL_API } from "../fontes/mds-misocial.ts";

// Resposta real do MI Social para Floriano (16/12/2026), só com os campos usados.
const resposta = JSON.parse(
  readFileSync(join(__dirname, "fixtures", "mds-misocial.json"), "utf8"),
) as { response: { numFound: number; docs: Record<string, unknown>[] } };

const valor = (codigo: string, periodo: string) =>
  transformar(resposta).valores.find((v) => v.indicador_codigo === codigo && v.periodo === periodo);

describe("MDS — MI Social", () => {
  it("lê os valores de novembro de 2026", () => {
    expect(valor("mds_cadunico_familias", "2026-11-01")?.valor).toBe(16761);
    expect(valor("mds_cadunico_pessoas", "2026-11-01")?.valor).toBe(34665);
    expect(valor("mds_bolsa_familia_familias", "2026-11-01")?.valor).toBe(7478);
    expect(valor("mds_cras", "2026-11-01")?.valor).toBe(2);
    expect(valor("mds_creas", "2026-11-01")?.valor).toBe(1);
  });

  it("não cria meses que o serviço não publicou", () => {
    // Dezembro de 2026 ainda vem sem esses campos; o Bolsa Família não tem dado em 2022.
    expect(valor("mds_cadunico_familias", "2026-12-01")).toBeUndefined();
    expect(valor("mds_bolsa_familia_familias", "2022-06-01")).toBeUndefined();
    expect(valor("mds_cras", "2020-01-01")).toBeUndefined();
  });

  it("trata zero explícito como não informado, nunca como zero", () => {
    const copia = structuredClone(resposta);
    copia.response.docs.at(-2)!["cadsuas_qtd_creas_i"] = 0;
    const v = transformar(copia).valores.find(
      (x) => x.indicador_codigo === "mds_creas" && x.periodo === "2026-11-01",
    );
    expect(v).toMatchObject({ valor: null, situacao: "indisponivel" });
  });

  it("recusa resposta incompleta, de outro município ou com valor estranho", () => {
    const incompleta = structuredClone(resposta);
    incompleta.response.numFound += 1;
    expect(() => transformar(incompleta)).toThrow(/devolveu 288 de 289/);

    const outro = structuredClone(resposta);
    outro.response.docs[0]!["codigo_ibge"] = "220040";
    expect(() => transformar(outro)).toThrow(/outro município/);

    const estranho = structuredClone(resposta);
    estranho.response.docs.at(-2)!["cadsuas_qtd_cras_i"] = 2.5;
    expect(() => transformar(estranho)).toThrow(/valor inesperado/);
  });

  it("pede só Floriano e os campos usados", async () => {
    let chamada = "";
    const falso = (async (url: string) => {
      chamada = url;
      return new Response(JSON.stringify(resposta));
    }) as unknown as typeof fetch;
    await extrair(falso);
    expect(chamada).toBe(URL_API);
    expect(URL_API).toContain("fq=codigo_ibge:220390");
    expect(URL_API).toContain("cadun_qtd_familias_cadastradas_i");
    expect(URL_API).not.toContain("pbf_vlr_repassado_d");
  });

  it("gera lote aceito pela função real de ingestão", async () => {
    const { carregar } = await criarBancoDeTeste();
    const lote = transformar(resposta);
    const primeira = await carregar(lote);
    expect(primeira).toMatchObject({ valores_alterados: lote.valores.length });
    expect(await carregar(lote)).toMatchObject({ valores_alterados: 0 });
  }, 60_000);
});
