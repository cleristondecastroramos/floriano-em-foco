import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/indicadores.functions", () => ({
  listarIndicadores: vi.fn(),
  obterIndicador: vi.fn(),
  listarFontes: vi.fn(),
}));

import { CartaoIndicador } from "@/components/cartao-indicador";
import type { IndicadorRecente } from "@/lib/indicadores";
import { renderizarComRotas } from "./renderizar";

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
  it("junta o % ao número e mantém as outras unidades separadas", async () => {
    await renderizarComRotas(
      <CartaoIndicador indicador={{ ...base, unidade: "%", valor: 97.9, casas_decimais: 1 }} />,
    );
    expect(await screen.findByText("97,9%")).toBeInTheDocument();
  });

  it("escreve o real antes do número, sem quebrar a linha", async () => {
    await renderizarComRotas(
      <CartaoIndicador indicador={{ ...base, unidade: "R$", valor: 2108.95, casas_decimais: 2 }} />,
    );
    // O texto é comparado com espaços normalizados; o caractere exato é conferido em seguida.
    const valor = await screen.findByText("R$ 2.108,95");
    expect(valor.textContent).toBe("R$\u00a02.108,95");
  });

  it("mostra valor, período, fonte com link e data de atualização", async () => {
    await renderizarComRotas(<CartaoIndicador indicador={base} />);
    expect(
      await screen.findByRole("heading", { name: "Estabelecimentos de saúde" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Estabelecimentos de saúde" })).toHaveAttribute(
      "href",
      "/indicadores/estabelecimentos",
    );
    expect(screen.getByText("1.234")).toBeInTheDocument();
    // O período é lido junto com o rótulo pelo leitor de tela.
    expect(
      screen.getByText("Período de referência:", { exact: false }).parentElement,
    ).toHaveTextContent("Período de referência: 2024");
    expect(screen.getByRole("link", { name: /CNES/ })).toHaveAttribute(
      "href",
      "https://cnes.datasus.gov.br",
    );
    expect(screen.getByText("16/12/2026")).toBeInTheDocument();
  });

  it("explica valor suprimido em vez de mostrar número", async () => {
    await renderizarComRotas(
      <CartaoIndicador indicador={{ ...base, valor: null, situacao: "suprimido" }} />,
    );
    expect(await screen.findByText("Suprimido")).toBeInTheDocument();
    expect(screen.getByText(/sigilo/)).toBeInTheDocument();
    expect(screen.queryByText("estabelecimentos")).not.toBeInTheDocument();
  });

  it("identifica dado de exemplo sem link de fonte", async () => {
    await renderizarComRotas(<CartaoIndicador indicador={{ ...base, exemplo: true }} />);
    expect(await screen.findByText("Dado de exemplo (fictício)")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /CNES/ })).not.toBeInTheDocument();
  });
});
