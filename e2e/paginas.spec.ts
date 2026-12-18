import { expect, test } from "@playwright/test";

// Fase 3: páginas de tema e de indicador, comparação e busca global.

test("endereço antigo do tema redireciona para /temas/", async ({ page, request }) => {
  const resposta = await request.get("/?eixo=assistencia_social", { maxRedirects: 0 });
  expect(resposta.status()).toBe(301);
  expect(resposta.headers()["location"]).toMatch(/\/temas\/assistencia-social$/);
  expect((await request.get("/temas/nao-existe")).status()).toBe(404);

  await page.goto("/temas/meio-ambiente");
  await expect(page.getByRole("heading", { level: 1, name: "Meio ambiente" })).toBeVisible();
  await expect(
    page.getByText(/indicadores? de \d+ fontes?; a atualização mais recente/),
  ).toBeVisible();
  const principais = page.getByRole("region", { name: "Principais indicadores" });
  await expect(principais.locator("li")).toHaveCount(3);
  for (const cartao of await principais.locator("li").all()) {
    await expect(cartao.getByText("Fonte:")).toBeVisible();
    await expect(cartao.getByText("Atualizado em:")).toBeVisible();
  }
});

test("indicador: período na URL, ficha, comparação e citação", async ({ page }) => {
  await page.goto("/indicadores/mapbiomas_vegetacao_nativa?de=2010&ate=2020");
  const historico = page.getByRole("region", { name: "Série histórica" });
  await expect(
    page.getByRole("status").filter({ hasText: "Mostrando de 2010 a 2020" }),
  ).toBeVisible();
  await expect(historico.locator("tbody tr")).toHaveCount(11);
  // Com o recorte, o título não afirma nada sobre a série toda.
  await expect(page.locator(".grafico-titulo")).toHaveText("Vegetação nativa em Floriano, por ano");

  await page.getByRole("combobox", { name: "De", exact: true }).selectOption("2015");
  await expect(page).toHaveURL(/\?de=2015&ate=2020$/);
  await expect(historico.locator("tbody tr")).toHaveCount(6);
  await page.getByRole("link", { name: "Ver a série inteira" }).click();
  await expect(page).toHaveURL(/mapbiomas_vegetacao_nativa$/);

  const ficha = page.getByRole("region", { name: "Ficha do indicador" });
  for (const termo of [
    "Fórmula",
    "Periodicidade na fonte",
    "Licença",
    "Atualizado neste site em",
  ]) {
    await expect(ficha.getByText(termo, { exact: true })).toBeVisible();
  }
  await expect(page.getByRole("region", { name: "Comparação" })).toContainText(
    "ainda não tem os valores do Piauí, do Brasil",
  );

  await page.goto("/indicadores/cnes_unidades_basicas");
  await expect(page.locator("cite.citacao")).toContainText("Acesso em: [data da consulta].");
});

test("comparar: escolhe, remove e mostra valores por área", async ({ page }) => {
  await page.goto("/comparar");
  await expect(page.getByText("Nenhum indicador escolhido")).toBeVisible();
  await page.getByLabel("Adicionar indicador").selectOption("censo_populacao");
  await page.getByRole("button", { name: "Adicionar" }).click();
  await expect(page).toHaveURL(/indicadores=censo_populacao$/);
  await page.getByLabel("Adicionar indicador").selectOption("censo_rendimento_medio_responsavel");
  await page.getByRole("button", { name: "Adicionar" }).click();
  await expect(page).toHaveURL(/indicadores=censo_populacao%2Ccenso_rendimento_medio_responsavel$/);
  await expect(page.locator(".comparar-item")).toHaveCount(2);
  const area = page.getByRole("region", { name: "Por área dentro de Floriano" });
  await expect(area.getByRole("rowheader", { name: "Área urbana" })).toBeVisible();

  await page.getByRole("link", { name: "Remover População no Censo 2022" }).click();
  await expect(page.locator(".comparar-item")).toHaveCount(1);
});

test("comparar funciona sem JavaScript", async ({ browser, baseURL }) => {
  const contexto = await browser.newContext({ javaScriptEnabled: false });
  const pagina = await contexto.newPage();
  await pagina.goto(new URL("/comparar?indicadores=censo_populacao", baseURL).href);
  await pagina.getByLabel("Adicionar indicador").selectOption("inpe_focos_queimada");
  await pagina.getByRole("button", { name: "Adicionar" }).click();
  await expect(pagina.locator(".comparar-item")).toHaveCount(2);
  await contexto.close();
});

test("Ctrl+K leva à busca, e a busca do cabeçalho mostra os resultados", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "atalho de teclado só no computador");
  await page.goto("/glossario");
  await page.keyboard.press("Control+k");
  const campo = page.getByRole("searchbox", { name: "Buscar indicador" });
  await expect(campo).toBeFocused();
  await campo.fill("agua");
  await campo.press("Enter");
  await expect(page).toHaveURL(/\/\?busca=agua$/);
  await expect(page.locator(".busca-resultados a").first()).toBeVisible();
  await page.keyboard.press("Control+k");
  await expect(page.locator("#busca-indicador")).toBeFocused();
});
