// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  classeDoValor,
  classesPorQuantis,
  classificar,
  divisoes,
  ehDivisao,
  linhasDaTabela,
  malha,
  mapaDeFundo,
} from "@/lib/mapa";
import { cabecalhosDeSeguranca } from "@/lib/seguranca";

const geo = (nome: string) =>
  JSON.parse(readFileSync(join(__dirname, "..", "..", "public", "geo", `${nome}.json`), "utf8"));
const camadas = { bairros: geo("bairros"), situacao: geo("situacao"), setores: geo("setores") };

describe("tabela do mapa", () => {
  it("lista os 40 bairros em ordem alfabética, com os setores de cada um", () => {
    const linhas = linhasDaTabela("bairros", camadas);
    expect(linhas).toHaveLength(40);
    const nomes = linhas.map((l) => l.nome);
    expect(nomes).toEqual([...nomes].sort((a, b) => a.localeCompare(b, "pt-BR")));
    expect(linhas.find((l) => l.nome === "Centro")).toMatchObject({ codigo: "2203909001" });
    expect(linhas.every((l) => /^\d+ setor(es)? censitários?$/.test(l.detalhe))).toBe(true);
  });

  it("mostra a área urbana antes da rural, com 104 e 19 setores", () => {
    expect(linhasDaTabela("situacao", camadas)).toEqual([
      { codigo: "2203909_urbana", nome: "Área urbana", detalhe: "104 setores censitários" },
      { codigo: "2203909_rural", nome: "Área rural", detalhe: "19 setores censitários" },
    ]);
  });

  it("nomeia os setores urbanos sem bairro e os rurais", () => {
    const linhas = linhasDaTabela("setores", camadas);
    expect(linhas).toHaveLength(123);
    expect(linhas.filter((l) => l.nome === "Área urbana, sem bairro")).toHaveLength(3);
    expect(linhas.filter((l) => l.nome === "Área rural")).toHaveLength(19);
  });
});

describe("classes do mapa coroplético", () => {
  it("divide por quantis e deixa nulos sem classe", () => {
    const limites = classesPorQuantis([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5);
    expect(limites).toEqual([3, 5, 7, 9]);
    expect(classeDoValor(1, limites)).toBe(0);
    expect(classeDoValor(10, limites)).toBe(4);
    expect(classeDoValor(null, limites)).toBeNull();
  });

  it("não cria classes repetidas quando os valores são iguais", () => {
    expect(classesPorQuantis([5, 5, 5, 5])).toEqual([]);
    expect(classesPorQuantis([null, null])).toEqual([]);
  });
});

describe("configuração do mapa", () => {
  it("bate com os metadados gerados junto com a malha", () => {
    const meta = geo("metadados") as { ano_malha: number; publicado_em: string };
    expect(malha.ano).toBe(meta.ano_malha);
    expect(malha.publicadaEm).toBe(meta.publicado_em);
  });

  it("libera no CSP só a origem dos blocos do mapa de fundo", () => {
    expect(cabecalhosDeSeguranca["Content-Security-Policy"]).toContain(
      `img-src 'self' data: ${mapaDeFundo.origem};`,
    );
    expect(mapaDeFundo.urlDosBlocos.startsWith(`${mapaDeFundo.origem}/`)).toBe(true);
  });

  it("reconhece só as divisões conhecidas", () => {
    expect(divisoes.map((d) => d.id)).toEqual(["bairros", "situacao", "setores"]);
    expect(ehDivisao("bairros")).toBe(true);
    expect(ehDivisao("municipio")).toBe(false);
  });
});

describe("faixas do mapa colorido", () => {
  it("descreve cada faixa pelos valores que ela contém e deixa nulos sem classe", () => {
    const valores = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((valor, i) => ({
      codigo: String(i),
      valor,
    }));
    const { classes, faixas } = classificar([...valores, { codigo: "x", valor: null }], 5);
    expect(faixas).toEqual([
      { min: 10, max: 20 },
      { min: 30, max: 40 },
      { min: 50, max: 60 },
      { min: 70, max: 80 },
      { min: 90, max: 100 },
    ]);
    expect(classes.get("0")).toBe(0);
    expect(classes.get("9")).toBe(4);
    expect(classes.has("x")).toBe(false);
  });

  it("não cria faixas vazias quando há poucos valores distintos", () => {
    const { faixas, classes } = classificar(
      [
        { codigo: "a", valor: 5 },
        { codigo: "b", valor: 5 },
        { codigo: "c", valor: 9 },
      ],
      5,
    );
    expect(faixas.length).toBeLessThanOrEqual(2);
    expect(Math.max(...classes.values())).toBe(faixas.length - 1);
  });
});
