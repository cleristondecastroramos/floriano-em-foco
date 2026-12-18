import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { TabelaNoMunicipio } from "@/components/tabela-no-municipio";
import type { ValorNoMunicipio } from "@/types/banco";
import { renderizarComRotas } from "./renderizar";

const base: ValorNoMunicipio = {
  indicador_codigo: "censo_alfabetizacao_15_mais",
  indicador_nome: "Taxa de alfabetização (15 anos ou mais)",
  eixo: "educacao",
  unidade: "%",
  casas_decimais: 1,
  granularidade: "anual",
  ordem: 300,
  territorio_codigo: "2203909_urbana",
  territorio_nome: "Floriano (área urbana)",
  territorio_nivel: "situacao",
  periodo: "2022-01-01",
  valor: 91.68,
  situacao: "ok",
  atualizado_em: "2026-12-17T12:00:00Z",
  fonte_nome: "Censo Demográfico 2022",
  exemplo: false,
};

describe("TabelaNoMunicipio", () => {
  it("lista áreas urbana e rural antes dos bairros, em ordem alfabética, sem zero no lugar de sigilo", async () => {
    await renderizarComRotas(
      <TabelaNoMunicipio
        codigo={base.indicador_codigo}
        nome={base.indicador_nome}
        valores={[
          {
            ...base,
            territorio_codigo: "2203909002",
            territorio_nome: "Ibiapaba",
            territorio_nivel: "bairro",
            valor: 90,
          },
          {
            ...base,
            territorio_codigo: "2203909_rural",
            territorio_nome: "Floriano (área rural)",
            valor: 72.71,
          },
          {
            ...base,
            territorio_codigo: "2203909001",
            territorio_nome: "Centro",
            territorio_nivel: "bairro",
            valor: null,
            situacao: "suprimido",
          },
          base,
        ]}
      />,
    );
    const linhas = within(await screen.findByRole("table"))
      .getAllByRole("row")
      .slice(1);
    expect(linhas.map((l) => l.textContent)).toEqual([
      "Área urbana91,7%",
      "Área rural72,7%",
      "CentroSuprimido",
      "Ibiapaba90,0%",
    ]);
    expect(screen.getByRole("link", { name: "Ver no mapa" })).toHaveAttribute(
      "href",
      "/mapa?indicador=censo_alfabetizacao_15_mais",
    );
  });

  it("sem bairros, leva ao mapa já na divisão urbana e rural", async () => {
    await renderizarComRotas(
      <TabelaNoMunicipio codigo="censo_idade_mediana" nome="Idade mediana" valores={[base]} />,
    );
    expect(await screen.findByRole("link", { name: "Ver no mapa" })).toHaveAttribute(
      "href",
      "/mapa?divisao=situacao&indicador=censo_idade_mediana",
    );
  });
});
