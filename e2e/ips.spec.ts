import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { IPS_PUBLICADO } from "../src/lib/ips";

// O IPS Brasil só aparece com IPS_PUBLICADO (src/lib/ips.ts); os testes seguem a chave.

test.describe("IPS Brasil", () => {
  test("fica fora do ar enquanto não for publicado", async ({ page, request }) => {
    test.skip(IPS_PUBLICADO, "o IPS está publicado");
    expect((await request.get("/ips")).status()).toBe(404);
    expect((await request.get("/indicadores/ips_indice")).status()).toBe(404);
    expect(await (await request.get("/sitemap.xml")).text()).not.toContain("/ips");
    await page.goto("/temas/contexto");
    await expect(page.getByText(/Progresso Social/)).toHaveCount(0);
  });

  test("mostra a árvore com farol explicado, aviso e citação, sem violações", async ({ page }) => {
    test.skip(!IPS_PUBLICADO, "o IPS ainda não foi publicado");
    await page.goto("/ips");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Índice de Progresso Social (IPS)",
    );
    await expect(page.getByRole("note")).toContainText("não são estritamente comparáveis");
    await expect(
      page.getByText(/grupo de 50 municípios .* mesma faixa de PIB per capita/),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Oportunidades", level: 2 })).toBeVisible();
    await expect(page.getByText(/^Fonte: IPS Brasil 2026/)).toBeVisible();

    await page.getByRole("link", { name: "2024", exact: true }).click();
    await expect(page).toHaveURL(/\/ips\?edicao=2024$/);
    await expect(page.getByRole("heading", { name: /IPS Brasil 2024/ })).toBeVisible();
    await expect(page.getByRole("link", { name: "2024", exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );

    const resultado = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(resultado.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });

  test("página de indicador do IPS tem tabela por edição e nenhum gráfico", async ({ page }) => {
    test.skip(!IPS_PUBLICADO, "o IPS ainda não foi publicado");
    await page.goto("/indicadores/ips_mortalidade_ate_5_anos");
    await expect(page.getByRole("heading", { name: "Por edição do IPS Brasil" })).toBeVisible();
    await expect(page.getByRole("table").getByRole("row")).toHaveCount(4);
    await expect(page.getByRole("img")).toHaveCount(0);
    await expect(page.getByRole("note")).toContainText("não são estritamente comparáveis");
    const resultado = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(resultado.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
});
