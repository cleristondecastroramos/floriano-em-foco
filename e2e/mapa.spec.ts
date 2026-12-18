import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// PNG transparente de 1x1: os testes não pedem imagens ao servidor do OpenStreetMap, que
// proíbe acesso automatizado em massa (https://operations.osmfoundation.org/policies/tiles/).
const pixel = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

async function abrirMapa(page: Page, caminho = "/mapa") {
  const blocos: string[] = [];
  await page.route("https://tile.openstreetmap.org/**", (rota) => {
    blocos.push(rota.request().url());
    return rota.fulfill({ status: 200, contentType: "image/png", body: pixel });
  });
  await page.goto(caminho);
  await expect(
    page.locator(".leaflet-container path.area-do-mapa").filter({ visible: true }).first(),
  ).toBeVisible();
  return blocos;
}

test("o mapa mostra as divisões, a legenda, a atribuição e a tabela", async ({ page }) => {
  const erros: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") erros.push(m.text());
  });
  page.on("pageerror", (e) => erros.push(e.message));
  const blocos = await abrirMapa(page);

  await expect(page.locator(".leaflet-control-attribution")).toContainText(
    "colaboradores do OpenStreetMap",
  );
  await expect(page.locator(".leaflet-control-attribution")).toContainText(
    "IBGE, Censo Demográfico 2022",
  );
  await expect(page.getByRole("heading", { name: "Legenda" })).toBeVisible();
  const tabela = page.getByRole("table", { name: /Bairros de Floriano/ });
  await expect(tabela.locator("tbody tr")).toHaveCount(40);
  await expect(page.locator("path.area-do-mapa")).toHaveCount(40);

  await page.getByRole("radio", { name: "Área urbana e rural" }).check();
  await expect(page).toHaveURL(/divisao=situacao/);
  await expect(
    page.getByRole("table", { name: /Área urbana e rural/ }).locator("tbody tr"),
  ).toHaveCount(2);

  await page.getByRole("radio", { name: "Setores censitários" }).check();
  await expect(page).toHaveURL(/divisao=setores/);
  await expect(
    page.getByRole("table", { name: /Setores censitários/ }).locator("tbody tr"),
  ).toHaveCount(123);
  await expect(page.getByText("Amolar", { exact: true })).toBeVisible();

  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sobra, "a página não rola para os lados").toBeLessThanOrEqual(0);
  expect(blocos.length).toBeGreaterThan(0);
  expect(erros).toEqual([]);
});

test("a divisão da URL é mantida ao recarregar", async ({ page }) => {
  await abrirMapa(page, "/mapa?divisao=setores");
  await expect(page.getByRole("radio", { name: "Setores censitários" })).toBeChecked();
});

test("o Leaflet só é baixado na página do mapa", async ({ page }) => {
  const arquivos: string[] = [];
  page.on("request", (r) => arquivos.push(r.url()));
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect(arquivos.filter((u) => /leaflet|\/geo\//.test(u))).toEqual([]);
});

for (const divisao of ["bairros", "situacao", "setores"]) {
  test(`mapa sem violações de acessibilidade (${divisao})`, async ({ page }) => {
    await abrirMapa(page, `/mapa?divisao=${divisao}`);
    const resultado = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const resumo = resultado.violations.map(
      (v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`,
    );
    expect(resumo).toEqual([]);
  });
}

test("com números do Censo carregados, colore o mapa e põe o valor na tabela", async ({ page }) => {
  await abrirMapa(page);
  const seletor = page.getByLabel("Colorir o mapa por");
  test.skip((await seletor.count()) === 0, "o banco ainda não tem valores por bairro");

  const opcao = await seletor.locator("option", { hasText: "Taxa de alfabetização" }).count();
  test.skip(opcao === 0, "sem o indicador de alfabetização por bairro");
  await seletor.selectOption({ label: "Taxa de alfabetização (15 anos ou mais)" });
  await expect(page).toHaveURL(/indicador=censo_alfabetizacao_15_mais/);
  await expect(page.getByRole("heading", { name: /Legenda: Taxa de alfabetização/ })).toBeVisible();

  const tabela = page.getByRole("table", { name: /Taxa de alfabetização/ });
  await expect(tabela.locator("tbody tr")).toHaveCount(40);
  await expect(tabela.locator("tbody tr").first().locator("td").first()).toHaveText(/%$/);
  const cores = await page
    .locator("path.area-do-mapa")
    .evaluateAll((ps) => new Set(ps.map((p) => p.getAttribute("fill"))).size);
  expect(cores).toBeGreaterThan(1);
  await expect(page.getByText(/Fonte: Censo Demográfico 2022/)).toBeVisible();

  const resultado = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(resultado.violations).toEqual([]);
});
