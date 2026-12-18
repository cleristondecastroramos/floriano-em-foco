import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/indicadores.functions", () => ({
  listarIndicadores: vi.fn(),
  obterIps: vi.fn(),
}));

import { SeloFarol } from "@/features/ips/farol";
import { TabelaEdicoesIps } from "@/features/ips/tabela-edicoes";
import { ipsQueryOptions } from "@/lib/indicadores";
import {
  AVISO_COMPARABILIDADE,
  EXPLICACAO_FAROL,
  IPS_PUBLICADO,
  type Farol,
  grupoDeComparacao,
  montarArvoreIps,
  normalizarEdicao,
} from "@/lib/ips";
import { Route as RotaIps } from "@/routes/ips";
import { gerarSitemap } from "@/routes/sitemap[.]xml";

const item = (codigo: string, pai_codigo: string | null, ordem: number) => ({
  codigo,
  nome: codigo,
  pai_codigo,
  unidade: "pontos (0 a 100)",
  casas_decimais: 2,
  ordem,
});
const valor = (indicador_codigo: string, ano: string, v: number, farol: Farol = "neutro") => ({
  indicador_codigo,
  periodo: `${ano}-01-01`,
  valor: v,
  situacao: "ok" as const,
  observacao: `IPS Brasil ${ano}`,
  atualizado_em: "2026-12-17T12:00:00Z",
  farol,
});

const itens = [
  item("ips_indice", null, 1),
  item("ips_dimensao_oportunidades", "ips_indice", 2),
  item("ips_componente_liberdades", "ips_dimensao_oportunidades", 3),
  item("ips_trabalho_infantil", "ips_componente_liberdades", 4),
  item("ips_pracas_parques", "ips_componente_liberdades", 5),
];
const valores = [
  valor("ips_indice", "2024", 61.85, "forte"),
  valor("ips_indice", "2026", 60.75),
  valor("ips_dimensao_oportunidades", "2024", 50),
  valor("ips_dimensao_oportunidades", "2026", 51),
  valor("ips_componente_liberdades", "2024", 40),
  valor("ips_componente_liberdades", "2026", 41),
  valor("ips_trabalho_infantil", "2024", 0.86),
  valor("ips_pracas_parques", "2024", 1),
  valor("ips_pracas_parques", "2026", 1.03, "fraco"),
];

describe("IPS Brasil no site", () => {
  it("fica fora do ar enquanto a licença dos dados não for confirmada", async () => {
    expect(IPS_PUBLICADO).toBe(false);
    expect(gerarSitemap([])).not.toContain("/ips");
    const loader = RotaIps.options.loader as unknown as (a: unknown) => Promise<unknown>;
    await expect(loader({ context: { queryClient: new QueryClient() } })).rejects.toMatchObject({
      isNotFound: true,
    });
  });

  it("monta a árvore de uma edição só com os itens que existem nela", () => {
    const arvore = montarArvoreIps(itens, valores, "2026")!;
    expect(arvore.valor?.valor).toBe(60.75);
    const componente = arvore.filhos[0]!.filhos[0]!;
    expect(componente.filhos.map((f) => f.codigo)).toEqual(["ips_pracas_parques"]);
    const de2024 = montarArvoreIps(itens, valores, "2024")!;
    expect(de2024.filhos[0]!.filhos[0]!.filhos.map((f) => f.codigo)).toEqual([
      "ips_trabalho_infantil",
      "ips_pracas_parques",
    ]);
    expect(montarArvoreIps(itens, valores, "2025")).toBeNull();
  });

  it("escolhe a edição mais recente por padrão e lê o grupo de comparação", () => {
    expect(normalizarEdicao()).toBe("2026");
    expect(normalizarEdicao("1999")).toBe("2026");
    expect(normalizarEdicao("2024")).toBe("2024");
    expect(
      grupoDeComparacao(
        "IPS Brasil 2026. Grupo de comparação do farol (50 municípios da mesma faixa de PIB per capita): Floriano (PI), Picos (PI).",
      ),
    ).toEqual(["Floriano (PI)", "Picos (PI)"]);
    expect(grupoDeComparacao("IPS Brasil 2026")).toEqual([]);
  });

  it("mostra o farol com texto, não só com cor", () => {
    render(<SeloFarol farol="fraco" />);
    expect(screen.getByText("Relativamente fraco")).toBeInTheDocument();
  });

  it("mostra a tabela por edição com aviso, farol, citação e explicação do grupo", () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(ipsQueryOptions().queryKey, { itens, valores });
    render(
      <QueryClientProvider client={queryClient}>
        <TabelaEdicoesIps
          codigo="ips_pracas_parques"
          nome="Praças e parques"
          unidade="hectares por 10 mil habitantes"
          casasDecimais={2}
        />
      </QueryClientProvider>,
    );
    expect(screen.getByRole("note")).toHaveTextContent(AVISO_COMPARABILIDADE);
    const linhas = within(screen.getByRole("table")).getAllByRole("row");
    expect(linhas.map((l) => l.querySelector("th")?.textContent)).toEqual([
      "Edição",
      "2026",
      "2024",
    ]);
    expect(linhas[1]).toHaveTextContent("1,03");
    expect(linhas[1]).toHaveTextContent("Relativamente fraco");
    expect(screen.getByText(/Fonte: IPS Brasil 2026, 2024/)).toBeInTheDocument();
    // A licença exige fonte, edição e link para o IPS Brasil.
    expect(screen.getByRole("link", { name: /ipsbrasil\.org\.br/ })).toHaveAttribute(
      "href",
      "https://ipsbrasil.org.br/",
    );
    expect(screen.getByText(EXPLICACAO_FAROL)).toBeInTheDocument();
    expect(EXPLICACAO_FAROL).toMatch(/50 municípios.*mesma faixa de PIB per capita/);
    expect(screen.queryByRole("img")).toBeNull();
  });
});
