import { expect, test } from "@playwright/test";

test.describe("navegação", () => {
  test("início mostra destaques, temas e perguntas, e leva ao tema e ao indicador", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: /Dados Públicos/ })).toBeVisible();

    // Destaques: no máximo seis, um por tema, cada um com período e fonte.
    const destaques = page.locator(".destaque");
    expect(await destaques.count()).toBeGreaterThanOrEqual(4);
    expect(await destaques.count()).toBeLessThanOrEqual(6);
    for (const d of await destaques.all()) {
      await expect(d.getByText("Período:")).toBeVisible();
      await expect(d.getByText("Fonte:")).toBeVisible();
      await expect(d.locator(".destaque-variacao")).not.toBeEmpty();
    }
    const temasDosDestaques = await page.locator(".destaque .tema-selo").allTextContents();
    expect(new Set(temasDosDestaques).size).toBe(temasDosDestaques.length);

    const perguntas = page.getByRole("region", { name: "Perguntas que este painel responde" });
    await perguntas.getByRole("link", { name: "Escolas de educação básica" }).click();
    await expect(page).toHaveURL(/\/indicadores\/inep_escolas_educacao_basica$/);
    await page.goBack();

    const temas = page.getByRole("region", { name: "Temas" });
    await temas.getByRole("link", { name: /^Educação/ }).click();
    await expect(page).toHaveURL(/\/temas\/educacao$/);
    await expect(page.getByRole("heading", { level: 1, name: "Educação" })).toBeVisible();
    const trilha = page.getByRole("navigation", { name: "Trilha de navegação" });
    await expect(trilha.getByRole("link", { name: "Início" })).toBeVisible();

    const primeiro = page.locator("main article h3 a").first();
    const nome = (await primeiro.textContent()) ?? "";
    await primeiro.click();
    await expect(page).toHaveURL(/\/indicadores\//);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(nome);
    await expect(page.locator("main")).toBeFocused();

    await page
      .getByRole("navigation", { name: "Trilha de navegação" })
      .getByRole("link", { name: "Educação" })
      .click();
    await expect(page).toHaveURL(/\/temas\/educacao$/);
  });

  test("a busca encontra indicadores sem diferença de acentos, também sem JavaScript", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByLabel("Buscar indicador").fill("matriculas");
    await expect(page.getByRole("status").filter({ hasText: /encontrado/ })).toBeVisible();
    await expect(page.locator(".busca-resultados a").first()).toContainText(/Matrículas/);

    const semJs = await page.context().browser()!.newContext({ javaScriptEnabled: false });
    const pagina = await semJs.newPage();
    await pagina.goto(new URL("/?busca=bolsa+familia", page.url()).href);
    await expect(pagina.locator(".busca-resultados a").first()).toContainText(/Bolsa Família/);
    await semJs.close();
  });

  test("voltar ao topo leva ao início da página", async ({ page }) => {
    await page.goto("/glossario");
    await page.getByRole("link", { name: "Voltar ao topo" }).click();
    await expect(page).toHaveURL(/#topo$/);
    // A rolagem pode ser suave (sem preferência por movimento reduzido): espera terminar.
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(5);
  });

  test("todo cartão mostra fonte e data de atualização", async ({ page }) => {
    await page.goto("/temas/assistencia-social");
    const cartoes = page.getByRole("main").locator("article");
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
