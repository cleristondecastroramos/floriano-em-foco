import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { EstadoCarregando, EstadoErro, EstadoVazio } from "@/components/estados";

describe("Estados da interface", () => {
  it("anuncia o carregamento para leitores de tela", () => {
    render(<EstadoCarregando mensagem="Carregando indicadores…" />);
    expect(screen.getByRole("status")).toHaveTextContent("Carregando indicadores…");
  });

  it("mostra o título do estado vazio", () => {
    render(<EstadoVazio titulo="Nenhum indicador disponível neste eixo" />);
    expect(screen.getByText("Nenhum indicador disponível neste eixo")).toBeInTheDocument();
  });

  it("mostra o erro como alerta e permite tentar novamente", () => {
    const aoTentarNovamente = vi.fn();
    render(<EstadoErro aoTentarNovamente={aoTentarNovamente} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível carregar os dados");
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(aoTentarNovamente).toHaveBeenCalledOnce();
    expect(screen.getByRole("link", { name: "Voltar ao início" })).toHaveAttribute("href", "/");
  });
});
