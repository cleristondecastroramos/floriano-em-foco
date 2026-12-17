// @vitest-environment node
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { CAMADAS, conferir, type NomeCamada } from "../geo/gerar-malha.ts";
import {
  areaKm2,
  contem,
  foraDe,
  problemasDaCamada,
  problemasDoAnel,
  somaDasAreas,
  type Colecao,
} from "../geo/validar.ts";

// Testa as camadas versionadas em public/geo (geradas por npm run geo:malha a partir da
// malha de setores do Censo 2022): o que o site entrega é o que foi conferido aqui.
const pasta = join(__dirname, "..", "..", "public", "geo");
const ler = (c: string) => JSON.parse(readFileSync(join(pasta, `${c}.json`), "utf8")) as Colecao;
const camadas = Object.fromEntries(CAMADAS.map((c) => [c, ler(c)])) as Record<NomeCamada, Colecao>;
const municipio = camadas.municipio.features[0]!;
const urbana = camadas.situacao.features.find((f) => f.properties["codigo"] === "2203909_urbana")!;

describe("malha de Floriano (public/geo)", () => {
  it("tem as camadas e feições esperadas, com códigos do IBGE", () => {
    expect(camadas.municipio.features.map((f) => f.properties)).toEqual([
      { codigo: "2203909", nome: "Floriano" },
    ]);
    expect(camadas.situacao.features.map((f) => f.properties["codigo"]).sort()).toEqual([
      "2203909_rural",
      "2203909_urbana",
    ]);
    expect(camadas.bairros.features).toHaveLength(40);
    expect(
      camadas.bairros.features.every((f) => /^2203909\d{3}$/.test(String(f.properties["codigo"]))),
    ).toBe(true);
    expect(camadas.setores.features).toHaveLength(123);
    expect(
      camadas.setores.features.every((f) => /^2203909\d{8}$/.test(String(f.properties["codigo"]))),
    ).toBe(true);
    expect(camadas.aglomerados.features.map((f) => f.properties["nome"]).sort()).toEqual([
      "Agrovila do PA Fazenda Coelho",
      "Amolar",
      "Comunidade Quilombola Manga",
    ]);
  });

  it("setores só trazem desenho, situação e bairro, sem números", () => {
    for (const f of camadas.setores.features) {
      expect(Object.keys(f.properties).sort()).toEqual(["bairro", "codigo", "situacao"]);
    }
    const semBairro = camadas.setores.features.filter((f) => f.properties["bairro"] === null);
    expect(semBairro.filter((f) => f.properties["situacao"] === "urbana")).toHaveLength(3);
    expect(semBairro.filter((f) => f.properties["situacao"] === "rural")).toHaveLength(19);
  });

  it("todas as geometrias são válidas: anéis fechados e sem arestas cruzadas", () => {
    expect(CAMADAS.flatMap((c) => problemasDaCamada(c, camadas[c]))).toEqual([]);
  });

  it("tudo fica dentro do município, e os bairros dentro da área urbana", () => {
    for (const c of ["situacao", "bairros", "setores", "aglomerados"] as const) {
      expect(foraDe(municipio.geometry, camadas[c]), c).toEqual([]);
    }
    expect(foraDe(urbana.geometry, camadas.bairros)).toEqual([]);
  });

  it("setores e situação cobrem o município sem sobra nem falta", () => {
    const total = areaKm2(municipio.geometry);
    // Área oficial do IBGE: 3.407,979 km²; a aproximação plana fica a menos de 3%.
    expect(Math.abs(total / 3407.979 - 1)).toBeLessThan(0.03);
    expect(somaDasAreas(camadas.setores) / total).toBeCloseTo(1, 3);
    expect(somaDasAreas(camadas.situacao) / total).toBeCloseTo(1, 3);
  });

  it("mantém os arquivos leves para o celular", () => {
    const kb = (c: string) => statSync(join(pasta, `${c}.json`)).size / 1024;
    expect(kb("municipio") + kb("situacao") + kb("bairros") + kb("aglomerados")).toBeLessThan(40);
    expect(kb("setores")).toBeLessThan(100);
  });

  it("registra fonte, ano da malha e data de publicação", () => {
    const meta = JSON.parse(readFileSync(join(pasta, "metadados.json"), "utf8")) as Record<
      string,
      unknown
    >;
    expect(meta).toMatchObject({ ano_malha: 2022, publicado_em: "2024-11-12" });
    expect(String(meta["fonte"])).toMatch(/IBGE/);
  });

  it("a conferência do gerador recusa bairros diferentes dos do IBGE", () => {
    const bairrosIbge: Colecao = {
      type: "FeatureCollection",
      features: camadas.bairros.features.map((f) => ({
        ...f,
        properties: { CD_BAIRRO: f.properties["codigo"]!, NM_BAIRRO: f.properties["nome"]! },
      })),
    };
    expect(() => conferir(camadas, bairrosIbge, camadas.municipio)).not.toThrow();
    bairrosIbge.features[0]!.properties["NM_BAIRRO"] = "Outro nome";
    expect(() => conferir(camadas, bairrosIbge, camadas.municipio)).toThrow(/diferem/);
  });
});

describe("conferências de geometria", () => {
  const quadrado = {
    type: "Polygon" as const,
    coordinates: [
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
        [0, 0],
      ] as [number, number][],
    ],
  };

  it("acha arestas cruzadas (gravata) e anel aberto", () => {
    expect(
      problemasDoAnel([
        [0, 0],
        [1, 1],
        [1, 0],
        [0, 1],
        [0, 0],
      ]),
    ).toEqual(["arestas 0 e 2 se cruzam"]);
    expect(
      problemasDoAnel([
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ]),
    ).toContain("anel aberto");
    expect(problemasDoAnel(quadrado.coordinates[0]!)).toEqual([]);
  });

  it("considera a borda como dentro e o exterior como fora", () => {
    expect(contem(quadrado, [0.5, 0.5])).toBe(true);
    expect(contem(quadrado, [1, 0.5])).toBe(true);
    expect(contem(quadrado, [1.5, 0.5])).toBe(false);
  });
});
