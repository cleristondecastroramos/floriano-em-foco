import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/indicadores.functions", () => ({
  listarIndicadores: vi.fn(),
  obterIndicador: vi.fn(),
  listarFontes: vi.fn(),
}));

import {
  anosDoEixo,
  descreverSerie,
  escalaVertical,
  periodosSemDado,
  resumirSerie,
  trechosContinuos,
} from "@/lib/serie";
import type { ValorSerie } from "@/types/banco";

const v = (periodo: string, valor: number | null, situacao: ValorSerie["situacao"] = "ok") => ({
  periodo,
  valor,
  situacao,
  observacao: null,
  atualizado_em: "2026-12-17T00:00:00Z",
});

describe("séries", () => {
  it("interrompe a linha em mês ausente, suprimido ou indisponível", () => {
    const serie = [
      v("2024-01-01", 10),
      v("2024-02-01", 11),
      // março ausente
      v("2024-04-01", 12),
      v("2024-05-01", null, "suprimido"),
      v("2024-06-01", 14),
      v("2024-07-01", 15),
    ];
    const trechos = trechosContinuos(serie, "mensal");
    expect(trechos.map((t) => t.map((p) => p.valor))).toEqual([[10, 11], [12], [14, 15]]);
    expect(periodosSemDado(serie, "mensal")).toBe(2);
  });

  it("trata séries anuais pelo ano", () => {
    const serie = [v("2020-01-01", 1), v("2021-01-01", 2), v("2023-01-01", 3)];
    expect(trechosContinuos(serie, "anual").map((t) => t.length)).toEqual([2, 1]);
    expect(periodosSemDado(serie, "anual")).toBe(1);
  });

  it("trata séries bienais (Ideb) sem contar os anos pares como falta", () => {
    const serie = [v("2019-01-01", 1), v("2021-01-01", 2), v("2023-01-01", 3), v("2027-01-01", 4)];
    expect(trechosContinuos(serie, "bienal").map((t) => t.length)).toEqual([3, 1]);
    expect(periodosSemDado(serie, "bienal")).toBe(1);
  });

  it("resume primeiro, último, menor e maior valor, ignorando o que não é número", () => {
    const resumo = resumirSerie([
      v("2020-01-01", 5),
      v("2021-01-01", null, "indisponivel"),
      v("2022-01-01", 2),
      v("2023-01-01", 9),
    ]);
    expect(resumo).toMatchObject({
      primeiro: { valor: 5 },
      ultimo: { valor: 9 },
      minimo: { periodo: "2022-01-01" },
      maximo: { periodo: "2023-01-01" },
      quantidade: 3,
    });
    expect(resumirSerie([v("2020-01-01", null, "suprimido")])).toBeNull();
  });

  it("descreve a série em texto para leitores de tela", () => {
    const texto = descreverSerie(
      [v("2024-01-01", 1500), v("2024-02-01", 1200)],
      "mensal",
      0,
      "famílias",
    );
    expect(texto).toBe(
      "Série de jan/2024 a fev/2024, com 2 valores. Primeiro valor: 1.500 famílias. " +
        "Último valor: 1.200 famílias. Menor valor: 1.200 famílias, em fev/2024. " +
        "Maior valor: 1.500 famílias, em jan/2024.",
    );
  });

  it("junta o símbolo de porcentagem ao número, sem espaço", () => {
    const texto = descreverSerie([v("2019-01-01", 6.4), v("2020-01-01", 12)], "anual", 1, "%");
    expect(texto).toContain("Primeiro valor: 6,4%.");
    expect(texto).toContain("Maior valor: 12,0%, em 2020.");
  });

  it("gera um eixo vertical a partir de zero com marcas redondas", () => {
    expect(escalaVertical(8141)).toEqual([0, 2000, 4000, 6000, 8000, 10000]);
    expect(escalaVertical(4)).toEqual([0, 1, 2, 3, 4]);
    expect(escalaVertical(0)).toEqual([0, 1]);
  });

  it("espaça os anos do eixo horizontal conforme a largura", () => {
    expect(anosDoEixo(2004, 2026, 12)).toEqual([
      2004, 2006, 2008, 2010, 2012, 2014, 2016, 2018, 2020, 2022, 2024, 2026,
    ]);
    expect(anosDoEixo(2004, 2026, 4)).toEqual([2010, 2020]);
    expect(anosDoEixo(2025, 2025, 4)).toEqual([2025]);
  });
});
