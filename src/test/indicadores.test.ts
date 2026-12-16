import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/indicadores.functions", () => ({ listarIndicadores: vi.fn() }));

import { filtrarIndicadores, normalizarEixo, type Indicador } from "@/lib/indicadores";

const indicadores: Indicador[] = ["saude", "educacao", "assistencia_social"].flatMap((eixo) =>
  [1, 2].map((numero) => ({
    id: `${eixo}-${numero}`,
    eixo,
    nome: `Indicador ${numero}`,
    valor: numero,
    unidade: "unidades",
    ano: 2025,
    fonte: "dado de exemplo",
    atualizado_em: "2026-12-16T00:00:00Z",
  })),
);

describe("Abas dos indicadores", () => {
  it.each(["saude", "educacao", "assistencia_social"] as const)(
    "mostra somente os dois indicadores do eixo %s",
    (eixo) => {
      const resultado = filtrarIndicadores(indicadores, eixo);
      expect(resultado.map((indicador) => indicador.id)).toEqual([`${eixo}-1`, `${eixo}-2`]);
    },
  );

  it("abre Saúde quando não há um eixo válido na URL", () => {
    expect(normalizarEixo()).toBe("saude");
    expect(normalizarEixo("inexistente")).toBe("saude");
    expect(normalizarEixo("educacao")).toBe("educacao");
  });
});
