import { expect, test } from "@playwright/test";

test.describe("cabeçalhos e SEO", () => {
  test("páginas saem com cabeçalhos de segurança", async ({ request }) => {
    const resposta = await request.get("/");
    const h = resposta.headers();
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  });

  test("página tem título, descrição, canônico e imagem de compartilhamento", async ({ page }) => {
    await page.goto("/glossario");
    await expect(page).toHaveTitle("Glossário · Dados Públicos Floriano/PI");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      "https://floriano-em-foco.vercel.app/glossario",
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      /\/compartilhar\.png$/,
    );
    const imagem = await page.request.get("/compartilhar.png");
    expect(imagem.headers()["content-type"]).toBe("image/png");
  });

  test("sitemap lista as páginas e os indicadores; robots aponta para ele", async ({ request }) => {
    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.headers()["content-type"]).toContain("application/xml");
    const xml = await sitemap.text();
    expect(xml).toContain("<loc>https://floriano-em-foco.vercel.app/glossario</loc>");
    expect(xml).toContain("<loc>https://floriano-em-foco.vercel.app/mapa</loc>");
    expect(xml).toContain("/indicadores/populacao_estimada</loc>");
    expect(xml).not.toContain("exemplo_");
    expect(await (await request.get("/robots.txt")).text()).toContain("Sitemap: https://");
  });
});

test("o CSP não bloqueia nada nas páginas (console sem erros)", async ({ page }) => {
  const erros: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") erros.push(m.text());
  });
  page.on("pageerror", (e) => erros.push(e.message));
  for (const caminho of ["/", "/indicadores/mds_cras", "/glossario", "/fontes"]) {
    await page.goto(caminho);
    await page.waitForLoadState("networkidle");
  }
  await page
    .getByRole("link", { name: /^Dados Públicos Floriano\/PI/ })
    .first()
    .click();
  await page
    .getByRole("main")
    .getByRole("link", { name: /^Saúde/ })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: "Saúde" })).toBeVisible();
  expect(erros).toEqual([]);
});

test("não mede acessos fora do endereço público", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("script[data-goatcounter]")).toHaveCount(0);
});
