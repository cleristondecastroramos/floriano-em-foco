import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { INDICADORES_SUBSTITUIDOS, substitutoDe } from "@/lib/caminhos-antigos";
import { Route } from "@/routes/indicadores.$codigo";

describe("endereços antigos de indicadores", () => {
  it("leva cada indicador removido a um indicador que existe na ingestão", () => {
    const siope = readFileSync("pipeline/fontes/fnde-siope.ts", "utf-8");
    for (const novo of Object.values(INDICADORES_SUBSTITUIDOS)) {
      expect(siope).toContain(`codigo: "${novo}"`);
    }
    expect(substitutoDe("tesouro_minimo_educacao")).toBe("siope_mde");
    expect(substitutoDe("siope_mde")).toBeUndefined();
    expect(substitutoDe("toString")).toBeUndefined();
  });

  it("redireciona com 301 antes de carregar a página", () => {
    const antes = Route.options.beforeLoad as unknown as (a: unknown) => void;
    let lancado: unknown;
    try {
      antes({ params: { codigo: "tesouro_fundeb_remuneracao" } });
    } catch (e) {
      lancado = e;
    }
    expect(lancado).toMatchObject({
      options: {
        statusCode: 301,
        to: "/indicadores/$codigo",
        params: { codigo: "siope_fundeb_remuneracao" },
      },
    });
    expect(() => antes({ params: { codigo: "siope_mde" } })).not.toThrow();
  });
});
