import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const paginas = [
  "/",
  "/?eixo=assistencia_social",
  "/?eixo=economia",
  "/?eixo=saneamento",
  "/?eixo=meio_ambiente",
  "/?eixo=conectividade",
  "/?eixo=participacao",
  "/indicadores/mds_cadunico_familias",
  "/indicadores/cnes_hospitais",
  "/indicadores/siope_mde",
  "/design",
  "/glossario",
  "/fontes",
  "/situacao",
  "/metodologia",
  "/privacidade",
];

test.describe("acessibilidade (WCAG 2.2 AA, axe-core)", () => {
  for (const caminho of paginas) {
    test(`sem violações em ${caminho}`, async ({ page }) => {
      await page.goto(caminho);
      await expect(page.locator("main")).toBeVisible();
      const resultado = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      const resumo = resultado.violations.map(
        (v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`,
      );
      expect(resumo).toEqual([]);
    });
  }
});
