// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it, vi } from "vitest";

import { criarBancoDeTeste } from "../../src/test/banco-de-teste";
import {
  extrair,
  hojeEmBrasilia,
  transformar,
  type Bruto,
} from "../fontes/cnes-estabelecimentos.ts";
import { buscarJson } from "../http.ts";

// Estabelecimentos ativos de Floriano coletados em 16/12/2026, só com os campos usados
// na contagem (sem nomes, endereços ou contatos).
const bruto = JSON.parse(
  readFileSync(join(__dirname, "fixtures", "cnes-estabelecimentos-ativos.json"), "utf8"),
) as Bruto;

const valorDe = (codigo: string) =>
  transformar(bruto).valores.find((v) => v.indicador_codigo === codigo)?.valor;

describe("CNES — estabelecimentos", () => {
  it("conta os estabelecimentos ativos por tipo", () => {
    expect(valorDe("cnes_estabelecimentos_ativos")).toBe(191);
    expect(valorDe("cnes_estabelecimentos_sus_ambulatorial")).toBe(76);
    expect(valorDe("cnes_unidades_basicas")).toBe(26);
    expect(valorDe("cnes_hospitais")).toBe(4);
    expect(valorDe("cnes_caps")).toBe(2);
  });

  it("grava no mês da coleta", () => {
    const lote = transformar(bruto);
    expect(new Set(lote.valores.map((v) => v.periodo))).toEqual(new Set(["2026-12-01"]));
    expect(lote.valores[0]!.observacao).toBe("Situação do cadastro em 2026-12-16.");
  });

  it("usa a data de Brasília, não a UTC", () => {
    // 01/01/2027 01:00 UTC ainda é 31/12/2026 em Brasília.
    expect(hojeEmBrasilia(new Date("2027-01-01T01:00:00Z"))).toBe("2026-12-31");
  });

  it("recusa resposta vazia ou de outro município", () => {
    expect(() => transformar({ ...bruto, estabelecimentos: [] })).toThrow(/nenhum/);
    const outro = { ...bruto.estabelecimentos[0]!, codigo_municipio: 220040 };
    expect(() => transformar({ ...bruto, estabelecimentos: [outro] })).toThrow(/outro município/);
  });

  it("percorre as páginas até a última e remove repetidos", async () => {
    const lista = bruto.estabelecimentos.slice(0, 45);
    const urls: string[] = [];
    const falso = vi.fn(async (url: string) => {
      urls.push(url);
      const offset = Number(new URL(url).searchParams.get("offset"));
      // A primeira página repete um item da segunda, como pode ocorrer se o cadastro mudar.
      const pagina = lista.slice(offset, offset + 20);
      if (offset === 0) pagina[19] = lista[20]!;
      return new Response(JSON.stringify({ estabelecimentos: pagina }));
    });
    const r = await extrair({
      fetchImpl: falso as unknown as typeof fetch,
      agora: new Date("2026-12-16T12:00:00Z"),
    });
    expect(urls).toHaveLength(3);
    expect(urls[0]).toContain("codigo_municipio=220390&status=1&limit=20&offset=0");
    expect(r.coletado_em).toBe("2026-12-16");
    expect(r.estabelecimentos).toHaveLength(44);
  });

  it("gera lote aceito pela função real de ingestão", async () => {
    const { carregar } = await criarBancoDeTeste();
    expect(await carregar(transformar(bruto))).toMatchObject({ valores_alterados: 5 });
    expect(await carregar(transformar(bruto))).toMatchObject({ valores_alterados: 0 });
  }, 60_000);
});

describe("buscarJson", () => {
  it("repete após falha de rede e desiste em erro 4xx", async () => {
    let n = 0;
    const instavel = vi.fn(async () => {
      if (++n < 3) throw new TypeError("fetch failed");
      return new Response("[1]");
    });
    await expect(
      buscarJson("https://x.gov.br/a", { fetchImpl: instavel as never, esperaBaseMs: 0 }),
    ).resolves.toEqual([1]);
    expect(instavel).toHaveBeenCalledTimes(3);

    const naoAchou = vi.fn(async () => new Response("", { status: 404 }));
    await expect(
      buscarJson("https://x.gov.br/a", { fetchImpl: naoAchou as never, esperaBaseMs: 0 }),
    ).rejects.toThrow("x.gov.br respondeu 404");
    expect(naoAchou).toHaveBeenCalledTimes(1);
  });

  it("mostra a causa de rede da falha", async () => {
    const recusa = vi.fn(async () => {
      throw new TypeError("fetch failed", {
        cause: Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" }),
      });
    });
    await expect(
      buscarJson("https://x.gov.br/a", {
        fetchImpl: recusa as never,
        esperaBaseMs: 0,
        tentativas: 1,
      }),
    ).rejects.toThrow("fetch failed (ECONNREFUSED connect ECONNREFUSED)");
  });

  it("desiste depois do número máximo de tentativas", async () => {
    const fora = vi.fn(async () => new Response("", { status: 503 }));
    await expect(
      buscarJson("https://x.gov.br/a", {
        fetchImpl: fora as never,
        esperaBaseMs: 0,
        tentativas: 2,
      }),
    ).rejects.toThrow(/após 2 tentativas: x.gov.br respondeu 503/);
  });
});
