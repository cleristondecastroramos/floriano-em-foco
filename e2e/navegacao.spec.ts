import { expect, test } from "@playwright/test";

test.describe("navegação", () => {
  test("início mostra os eixos, guarda o eixo na URL e leva ao indicador", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: /Floriano/ })).toBeVisible();
    await expect(page.getByText(/População estimada:/)).toBeVisible();

    await page.getByRole("tab", { name: "Educação" }).click();
    await expect(page).toHaveURL(/eixo=educacao/);
    const painel = page.getByRole("tabpanel");
    await expect(painel.getByRole("heading", { level: 2, name: "Educação" })).toBeVisible();

    const primeiro = painel.getByRole("heading", { level: 3 }).first().getByRole("link");
    const nome = (await primeiro.textContent()) ?? "";
    await primeiro.click();
    await expect(page).toHaveURL(/\/indicadores\//);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(nome);
    await expect(page.locator("main")).toBeFocused();

    await page.getByRole("link", { name: "Voltar aos indicadores" }).click();
    await expect(page).toHaveURL(/eixo=educacao/);
  });

  test("todo cartão mostra fonte e data de atualização", async ({ page }) => {
    await page.goto("/?eixo=assistencia_social");
    const cartoes = page.getByRole("tabpanel").locator("article");
    await expect(cartoes.first()).toBeVisible();
    for (const cartao of await cartoes.all()) {
      await expect(cartao.getByText("Fonte:")).toBeVisible();
      await expect(cartao.getByText("Atualizado em:")).toBeVisible();
      await expect(cartao.getByText(/fictício/)).toHaveCount(0);
    }
  });

  test("pular para o conteúdo é o primeiro foco do teclado", async ({ page, isMobile }) => {
    test.skip(isMobile, "teclado só no desktop");
    await page.goto("/glossario");
    await page.keyboard.press("Tab");
    const pular = page.getByRole("link", { name: "Pular para o conteúdo" });
    await expect(pular).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#conteudo$/);
  });

  test("glossário, sobre os dados e 404", async ({ page }) => {
    await page.goto("/glossario");
    await expect(page.getByRole("heading", { level: 1, name: "Glossário" })).toBeVisible();
    await expect(page.locator("#suprimido")).toContainText("Não quer dizer zero");

    await page.goto("/fontes");
    await expect(page.getByRole("heading", { level: 1, name: "Sobre os dados" })).toBeVisible();
    // Quatro fontes desde a Fase 3; outras entram quando são carregadas pela primeira vez.
    await expect(page.locator(".source-card").first()).toBeVisible();
    expect(await page.locator(".source-card").count()).toBeGreaterThanOrEqual(4);

    const resposta = await page.goto("/indicadores/nao_existe");
    expect(resposta?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Página não encontrada" })).toBeVisible();
  });

  test("nenhuma página rola para os lados", async ({ page }) => {
    for (const caminho of [
      "/",
      "/indicadores/mds_bolsa_familia_familias",
      "/glossario",
      "/fontes",
      "/situacao",
      "/metodologia",
      "/privacidade",
    ]) {
      await page.goto(caminho);
      const sobra = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(sobra, caminho).toBeLessThanOrEqual(0);
    }
  });
});

test("a página usa os dados do servidor, sem buscá-los de novo no navegador", async ({ page }) => {
  for (const caminho of ["/", "/indicadores/mds_cras", "/fontes"]) {
    const buscas: string[] = [];
    const registrar = (r: { url: () => string }) => {
      if (r.url().includes("/_serverFn/")) buscas.push(r.url());
    };
    page.on("request", registrar);
    await page.goto(caminho);
    await page.waitForLoadState("networkidle");
    page.off("request", registrar);
    expect(buscas, caminho).toEqual([]);
  }
});

test("situação dos dados mostra cada fonte com data e situação", async ({ page }) => {
  await page.goto("/situacao");
  await expect(page.getByRole("heading", { level: 1, name: "Situação dos dados" })).toBeVisible();
  const fontes = page.getByRole("table").first().getByRole("row");
  await expect(fontes.nth(4)).toBeVisible();
  expect(await fontes.count()).toBeGreaterThanOrEqual(5);
  for (const linha of (await fontes.all()).slice(1)) {
    await expect(linha.getByRole("cell").nth(1)).toHaveText(/\d{2}\/\d{2}\/\d{4}/);
    await expect(linha.getByRole("cell").nth(2)).toHaveText(
      /Em dia|Atualização atrasada|Última tentativa falhou/,
    );
  }
  await page.getByRole("link", { name: "População estimada" }).click();
  await expect(page).toHaveURL(/\/indicadores\/populacao_estimada$/);
});
