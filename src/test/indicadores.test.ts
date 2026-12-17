import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/indicadores.functions", () => ({ listarIndicadores: vi.fn() }));

import {
  filtrarIndicadores,
  formatarPeriodo,
  formatarValor,
  normalizarEixo,
  temDadosDeExemplo,
  type IndicadorRecente,
} from "@/lib/indicadores";

function indicador(parcial: Partial<IndicadorRecente>): IndicadorRecente {
  return {
    indicador_codigo: "codigo",
    eixo: "saude",
    indicador_nome: "Indicador",
    descricao: "",
    unidade: "unidades",
    casas_decimais: 0,
    granularidade: "anual",
    nivel_territorial: "municipio",
    como_ler: "",
    limitacoes: "",
    ordem: 0,
    territorio_codigo: "2203909",
    territorio_nome: "Floriano",
    territorio_nivel: "municipio",
    periodo: "2025-01-01",
    valor: 1,
    situacao: "ok",
    atualizado_em: "2026-12-16T12:00:00Z",
    fonte_codigo: "fonte",
    fonte_nome: "Fonte",
    fonte_orgao: "Órgão",
    fonte_url: "https://exemplo.gov.br",
    exemplo: false,
    ...parcial,
  };
}

describe("Abas dos indicadores", () => {
  it("filtra pelo eixo e ordena pela ordem definida", () => {
    const lista = [
      indicador({ indicador_codigo: "b", ordem: 2 }),
      indicador({ indicador_codigo: "x", eixo: "educacao" }),
      indicador({ indicador_codigo: "a", ordem: 1 }),
    ];
    expect(filtrarIndicadores(lista, "saude").map((i) => i.indicador_codigo)).toEqual(["a", "b"]);
    expect(filtrarIndicadores(lista, "assistencia_social")).toEqual([]);
  });

  it("abre Saúde quando não há um eixo válido na URL", () => {
    expect(normalizarEixo()).toBe("saude");
    expect(normalizarEixo("inexistente")).toBe("saude");
    expect(normalizarEixo("educacao")).toBe("educacao");
  });

  it("detecta dados de exemplo", () => {
    expect(temDadosDeExemplo([indicador({})])).toBe(false);
    expect(temDadosDeExemplo([indicador({}), indicador({ exemplo: true })])).toBe(true);
  });
});

describe("formatação", () => {
  it("usa vírgula decimal e as casas definidas", () => {
    expect(formatarValor(indicador({ valor: 87.5, casas_decimais: 1 }))).toBe("87,5");
    expect(formatarValor(indicador({ valor: 8420 }))).toBe("8.420");
  });

  it("nunca mostra zero para valor suprimido ou indisponível", () => {
    expect(formatarValor(indicador({ valor: null, situacao: "suprimido" }))).toBe("Suprimido");
    expect(formatarValor(indicador({ valor: null, situacao: "indisponivel" }))).toBe(
      "Indisponível",
    );
  });

  it("mostra o período conforme a granularidade", () => {
    expect(formatarPeriodo("2025-01-01", "anual")).toBe("2025");
    expect(formatarPeriodo("2025-03-01", "mensal")).toBe("mar/2025");
  });
});
