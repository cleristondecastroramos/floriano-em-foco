import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/indicadores.functions", () => ({ listarIndicadores: vi.fn() }));

import { CartaoIndicador } from "@/components/cartao-indicador";
import type { IndicadorRecente } from "@/lib/indicadores";

const base: IndicadorRecente = {
  indicador_codigo: "estabelecimentos",
  eixo: "saude",
  indicador_nome: "Estabelecimentos de saúde",
  descricao: "",
  unidade: "estabelecimentos",
  casas_decimais: 0,
  granularidade: "anual",
  nivel_territorial: "municipio",
  como_ler: "",
  limitacoes: "",
  ordem: 1,
  territorio_codigo: "2203909",
  territorio_nome: "Floriano",
  territorio_nivel: "municipio",
  periodo: "2024-01-01",
  valor: 1234,
  situacao: "ok",
  atualizado_em: "2026-12-16T12:00:00Z",
  fonte_codigo: "cnes",
  fonte_nome: "CNES",
  fonte_orgao: "Ministério da Saúde",
  fonte_url: "https://cnes.datasus.gov.br",
  exemplo: false,
};

describe("CartaoIndicador", () => {
  it("mostra valor, período, fonte com link e data de atualização", () => {
    render(<CartaoIndicador indicador={base} />);
    expect(screen.getByRole("heading", { name: "Estabelecimentos de saúde" })).toBeInTheDocument();
    expect(screen.getByText("1.234")).toBeInTheDocument();
    expect(screen.getByText("2024")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /CNES/ })).toHaveAttribute(
      "href",
      "https://cnes.datasus.gov.br",
    );
    expect(screen.getByText("16/12/2026")).toBeInTheDocument();
  });

  it("explica valor suprimido em vez de mostrar número", () => {
    render(<CartaoIndicador indicador={{ ...base, valor: null, situacao: "suprimido" }} />);
    expect(screen.getByText("Suprimido")).toBeInTheDocument();
    expect(screen.getByText(/sigilo/)).toBeInTheDocument();
    expect(screen.queryByText("estabelecimentos")).not.toBeInTheDocument();
  });

  it("identifica dado de exemplo sem link de fonte", () => {
    render(<CartaoIndicador indicador={{ ...base, exemplo: true }} />);
    expect(screen.getByText("Dado de exemplo (fictício)")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
