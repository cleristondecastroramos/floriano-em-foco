import { expect, test } from "@playwright/test";

/** Sistema de design (Fase 1 do redesenho): nome, cabeçalho, foco, movimento e guia interno. */

test("o nome antigo só aparece na nota histórica da página Sobre os dados", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Dados Públicos Floriano/PI");
  await expect(page.locator("body")).not.toContainText("Floriano em Foco");
  await expect(
    page.getByRole("link", { name: "Dados Públicos Floriano/PI, início" }).first(),
  ).toBeVisible();

  await page.goto("/fontes");
  await expect(
    page.getByText("o projeto de extensão começou com o nome Floriano em Foco"),
  ).toBeVisible();
});

test("rodapé tem o crédito da UFPI e o contato", async ({ page }) => {
  await page.goto("/glossario");
  const rodape = page.getByRole("contentinfo");
  await expect(rodape).toContainText("Universidade Federal do Piauí (UFPI)");
  await expect(rodape).toContainText("Contato: [PREENCHER]");
});

test("no celular, os temas ficam num menu que abre, fecha com Esc e fecha ao navegar", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "celular", "só no celular");
  await page.goto("/");
  const botao = page.getByRole("button", { name: "Menu" });
  const temas = page.getByRole("navigation", { name: "Temas" });
  await expect(botao).toHaveAttribute("aria-expanded", "false");
  await expect(temas).toBeHidden();

  await botao.click();
  await expect(botao).toHaveAttribute("aria-expanded", "true");
  await expect(temas).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(temas).toBeHidden();
  await expect(botao).toBeFocused();

  await botao.click();
  await temas.getByRole("link", { name: "Educação" }).click();
  await expect(page).toHaveURL(/\/temas\/educacao$/);
  await expect(botao).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("heading", { level: 1, name: "Educação" })).toBeVisible();
  await botao.click();
  await expect(temas.getByRole("link", { name: "Educação" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("no computador, os temas ficam visíveis no cabeçalho, sem botão de menu", async ({
  page,
}, info) => {
  test.skip(info.project.name === "celular", "só no computador");
  await page.goto("/temas/saneamento");
  await expect(page.getByRole("button", { name: "Menu" })).toBeHidden();
  const temas = page.getByRole("navigation", { name: "Temas" });
  await expect(temas.getByRole("link")).toHaveCount(9);
  await expect(temas.getByRole("link", { name: "Saneamento" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("foco visível de 3 px no primeiro elemento da página", async ({ page }) => {
  await page.goto("/glossario");
  await page.keyboard.press("Tab");
  const pular = page.getByRole("link", { name: "Pular para o conteúdo" });
  await expect(pular).toBeFocused();
  await expect(pular).toBeInViewport();
  const contorno = await pular.evaluate((el) => getComputedStyle(el).outlineWidth);
  expect(contorno).toBe("3px");
});

test("com movimento reduzido, nada anima", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/design");
  const duracao = await page
    .getByRole("button", { name: "Principal" })
    .evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration));
  expect(duracao).toBeLessThan(0.001);
});

test("guia visual interno: fora do sitemap, sem indexação, com dica acessível", async ({
  page,
  request,
}) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).not.toContain("/design");

  await page.goto("/design");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
  await expect(page.getByRole("heading", { name: "Guia visual", level: 1 })).toBeVisible();

  const dica = page.getByRole("button", { name: "O que é a receita de impostos?" });
  await dica.click();
  await expect(dica).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByText(/Impostos arrecadados pelo município/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText(/Impostos arrecadados pelo município/)).toBeHidden();
});

test("título do gráfico calculado a partir da série do SIOPE", async ({ page }) => {
  await page.goto("/indicadores/siope_mde");
  await expect(
    page.getByRole("heading", {
      name: /^Floriano (aplicou mais que o mínimo de 25%|aplicou pelo menos o mínimo de 25%|ficou abaixo do mínimo de 25%) em educação/,
    }),
  ).toBeVisible();
  await expect(page.getByText(/^Unidade: % · Floriano \(PI\) · \d{4} a \d{4}$/)).toBeVisible();
});
