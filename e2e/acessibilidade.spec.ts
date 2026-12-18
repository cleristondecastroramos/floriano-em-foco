import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const paginas = [
  "/",
  "/temas/assistencia-social",
  "/temas/economia",
  "/temas/saneamento",
  "/temas/meio-ambiente",
  "/temas/conectividade",
  "/temas/participacao",
  "/indicadores/mds_cadunico_familias",
  "/indicadores/cnes_hospitais",
  "/indicadores/siope_mde",
  "/temas/saude",
  "/temas/educacao",
  "/comparar",
  "/comparar?indicadores=censo_populacao,censo_rendimento_medio_responsavel",
  "/indicadores/mapbiomas_vegetacao_nativa?de=2000&ate=2010",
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
