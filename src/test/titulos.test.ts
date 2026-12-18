import { describe, expect, it } from "vitest";

import {
  MINIMOS_LEGAIS,
  regraExtremo,
  regraMinimoLegal,
  regraVariacao,
  subtituloDoGrafico,
  tituloCalculado,
  type ContextoDoTitulo,
  type MinimoLegal,
} from "@/lib/titulos";
import type { ValorSerie } from "@/types/banco";

/** Série anual a partir de pares [ano, valor]; `null` = sem valor ("indisponivel"). */
function anual(pares: [number, number | null, ("ok" | "suprimido" | "indisponivel")?][]) {
  return pares.map(([ano, valor, situacao]): ValorSerie => ({
    periodo: `${ano}-01-01`,
    valor,
    situacao: situacao ?? (valor === null ? "indisponivel" : "ok"),
    observacao: null,
    atualizado_em: "2026-12-18T00:00:00Z",
  }));
}

function ctx(serie: ValorSerie[], extra: Partial<ContextoDoTitulo> = {}): ContextoDoTitulo {
  return { serie, granularidade: "anual", casasDecimais: 2, unidade: "%", ...extra };
}

const MDE = MINIMOS_LEGAIS["siope_mde"] as MinimoLegal;

describe("regra do mínimo legal", () => {
  it("afirma 'mais que o mínimo em todos os anos' quando todos os valores passam do mínimo", () => {
    const serie = anual([
      [2008, 27.1],
      [2009, 25.01],
      [2010, 26.17],
    ]);
    expect(regraMinimoLegal(ctx(serie), MDE)?.texto).toBe(
      "Floriano aplicou mais que o mínimo de 25% em educação em todos os anos desde 2008",
    );
  });

  it("diz 'pelo menos o mínimo' quando algum ano fica exatamente no mínimo", () => {
    const serie = anual([
      [2008, 27.1],
      [2009, 25],
    ]);
    expect(regraMinimoLegal(ctx(serie), MDE)?.texto).toContain("pelo menos o mínimo de 25%");
  });

  it("compara o valor arredondado como aparece na tela (24,996 vira 25,00)", () => {
    const serie = anual([
      [2008, 27.1],
      [2009, 24.996],
    ]);
    expect(regraMinimoLegal(ctx(serie), MDE)?.texto).toContain("pelo menos o mínimo");
  });

  it("conta e lista os anos abaixo do mínimo", () => {
    const serie = anual([
      [2008, 27],
      [2009, 24.5],
      [2010, 26],
      [2011, 23],
    ]);
    expect(regraMinimoLegal(ctx(serie), MDE)?.texto).toBe(
      "Floriano ficou abaixo do mínimo de 25% em educação em 2 dos 4 anos (2009 e 2011)",
    );
  });

  it("não lista os anos quando são mais de três", () => {
    const serie = anual([
      [2008, 20],
      [2009, 21],
      [2010, 22],
      [2011, 23],
      [2012, 26],
    ]);
    expect(regraMinimoLegal(ctx(serie), MDE)?.texto).toBe(
      "Floriano ficou abaixo do mínimo de 25% em educação em 4 dos 5 anos",
    );
  });

  it("não afirma 'todos os anos' se falta um ano no meio da série", () => {
    const serie = anual([
      [2008, 27],
      [2010, 26],
    ]);
    expect(regraMinimoLegal(ctx(serie), MDE)).toBeNull();
  });

  it("não afirma nada se algum ano é suprimido ou indisponível", () => {
    expect(
      regraMinimoLegal(
        ctx(
          anual([
            [2008, 27],
            [2009, null, "suprimido"],
            [2010, 26],
          ]),
        ),
        MDE,
      ),
    ).toBeNull();
    expect(
      regraMinimoLegal(
        ctx(
          anual([
            [2008, 27],
            [2009, 26],
            [2010, null],
          ]),
        ),
        MDE,
      ),
    ).toBeNull();
  });

  it("não afirma nada com um único valor", () => {
    expect(regraMinimoLegal(ctx(anual([[2025, 26]])), MDE)).toBeNull();
  });

  it("usa 'meses' em séries mensais", () => {
    const serie: ValorSerie[] = ["2026-01-01", "2026-02-01"].map((periodo) => ({
      periodo,
      valor: 30,
      situacao: "ok",
      observacao: null,
      atualizado_em: "2026-12-18T00:00:00Z",
    }));
    expect(regraMinimoLegal(ctx(serie, { granularidade: "mensal" }), MDE)?.texto).toContain(
      "em todos os meses desde jan/2026",
    );
  });
});

describe("regra do maior e do menor valor da série", () => {
  it("anuncia o maior valor quando o último supera todos os anteriores", () => {
    const serie = anual([
      [2020, 10],
      [2021, 12],
      [2022, 15],
    ]);
    expect(regraExtremo(ctx(serie, { casasDecimais: 0, unidade: "escolas" }))?.texto).toBe(
      "15 escolas em 2022, o maior valor da série, que começa em 2020",
    );
  });

  it("anuncia o menor valor quando o último fica abaixo de todos os anteriores", () => {
    const serie = anual([
      [2020, 18.44],
      [2021, 19],
      [2022, 18.33],
    ]);
    expect(regraExtremo(ctx(serie))?.regra).toBe("menor_da_serie");
  });

  it("empate com um valor anterior não é recorde", () => {
    const serie = anual([
      [2020, 15],
      [2021, 12],
      [2022, 15],
    ]);
    expect(regraExtremo(ctx(serie, { casasDecimais: 0 }))).toBeNull();
  });

  it("diferença que some no arredondamento não é recorde", () => {
    const serie = anual([
      [2020, 15.001],
      [2021, 12],
      [2022, 15.004],
    ]);
    expect(regraExtremo(ctx(serie))).toBeNull();
  });

  it("exige pelo menos três valores", () => {
    expect(
      regraExtremo(
        ctx(
          anual([
            [2021, 1],
            [2022, 2],
          ]),
        ),
      ),
    ).toBeNull();
  });

  it("não afirma nada se o período mais recente não tem valor", () => {
    const serie = anual([
      [2020, 10],
      [2021, 12],
      [2022, 15],
      [2023, null, "suprimido"],
    ]);
    expect(regraExtremo(ctx(serie))).toBeNull();
  });
});

describe("regra da variação", () => {
  it("diz que subiu, com os dois valores e períodos", () => {
    const serie = anual([
      [2025, 64393],
      [2026, 64614],
    ]);
    expect(regraVariacao(ctx(serie, { casasDecimais: 0, unidade: "pessoas" }))?.texto).toBe(
      "Subiu de 64.393 pessoas em 2025 para 64.614 pessoas em 2026",
    );
  });

  it("diz que caiu", () => {
    const serie = anual([
      [2024, 18.44],
      [2026, 18.33],
    ]);
    expect(regraVariacao(ctx(serie))?.texto).toBe("Caiu de 18,44% em 2024 para 18,33% em 2026");
  });

  it("valores iguais na tela viram 'ficou em', nunca 'subiu' ou 'caiu'", () => {
    const serie = anual([
      [2024, 18.331],
      [2025, 18.334],
    ]);
    expect(regraVariacao(ctx(serie))?.texto).toBe("Ficou em 18,33% em 2024 e 2025");
  });

  it("não afirma nada se o período mais recente é suprimido", () => {
    const serie = anual([
      [2024, 10],
      [2025, null, "suprimido"],
    ]);
    expect(regraVariacao(ctx(serie))).toBeNull();
  });

  it("não afirma nada com um único valor", () => {
    expect(regraVariacao(ctx(anual([[2025, 10]])))).toBeNull();
  });
});

describe("escolha do título e subtítulo", () => {
  it("prefere o mínimo legal, depois o recorde, depois a variação", () => {
    const serie = anual([
      [2020, 26],
      [2021, 27],
      [2022, 28],
    ]);
    expect(tituloCalculado(ctx(serie), MDE)?.regra).toBe("minimo_legal");
    expect(tituloCalculado(ctx(serie))?.regra).toBe("maior_da_serie");
    const semRecorde = anual([
      [2020, 30],
      [2021, 27],
      [2022, 28],
    ]);
    expect(tituloCalculado(ctx(semRecorde))?.regra).toBe("variacao");
  });

  it("sem regra aplicável, não há título calculado", () => {
    expect(tituloCalculado(ctx(anual([[2025, 10]])))).toBeNull();
  });

  it("subtítulo traz unidade, lugar e período", () => {
    const serie = anual([
      [2008, 27],
      [2025, 26.17],
    ]);
    expect(subtituloDoGrafico(ctx(serie))).toBe("Unidade: % · Floriano (PI) · 2008 a 2025");
    expect(subtituloDoGrafico(ctx(anual([[2025, 1]])))).toBe("Unidade: % · Floriano (PI) · 2025");
  });

  it("só tem mínimos fixos em todo o período (o do Fundeb mudou em 2021)", () => {
    expect(Object.keys(MINIMOS_LEGAIS)).toEqual(["siope_mde"]);
  });
});
