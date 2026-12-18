import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";

test.describe("página do indicador", () => {
  test("endereço de indicador substituído redireciona com 301", async ({ request }) => {
    const resposta = await request.get("/indicadores/tesouro_minimo_educacao", { maxRedirects: 0 });
    expect(resposta.status()).toBe(301);
    expect(resposta.headers()["location"]).toMatch(/\/indicadores\/siope_mde$/);
  });

  test("série longa tem gráfico descrito em texto e tabela", async ({ page }) => {
    await page.goto("/indicadores/mds_bolsa_familia_familias");
    const grafico = page.getByRole("img", { name: /Famílias no Bolsa Família em Floriano/ });
    await expect(grafico).toBeVisible();
    await expect(page.locator(".chart desc")).toContainText(/^Série de jan\/2004 a /);
    await expect(page.getByText(/A linha é interrompida em \d+ períodos/)).toBeVisible();

    await page.getByText(/Ver os \d+ valores em tabela/).click();
    const tabela = page.getByRole("table");
    await expect(tabela.getByRole("columnheader", { name: "Período" })).toBeVisible();
    await expect(tabela.getByRole("row")).not.toHaveCount(1);
    await expect(page.getByRole("heading", { name: "Como ler" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Limitações" })).toBeVisible();
  });

  test("série de um valor explica a ausência de gráfico", async ({ page, request }) => {
    // Procura nos dados reais um indicador com um só valor (as séries crescem a cada carga).
    const sitemap = await (await request.get("/sitemap.xml")).text();
    const caminhos = [...sitemap.matchAll(/https?:\/\/[^/]+(\/indicadores\/[a-z0-9_]+)/g)].map(
      (m) => m[1]!,
    );
    let caminho: string | undefined;
    for (const c of caminhos) {
      if ((await (await request.get(c)).text()).includes("Por enquanto há só um valor publicado")) {
        caminho = c;
        break;
      }
    }
    test.skip(!caminho, "nenhum indicador com um só valor nos dados atuais");
    await page.goto(caminho!);
    await expect(page.getByText(/Por enquanto há só um valor publicado/)).toBeVisible();
    await expect(page.getByRole("img")).toHaveCount(0);
  });

  test("baixa o CSV no formato das planilhas em português", async ({ page, isMobile }) => {
    test.skip(isMobile, "download testado no desktop");
    await page.goto("/indicadores/populacao_estimada");
    await expect(page.getByRole("button", { name: "Baixar dados (CSV)" })).toBeEnabled();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Baixar dados (CSV)" }).click(),
    ]);
    expect(download.suggestedFilename()).toBe("floriano-populacao-estimada.csv");
    const bytes = await readFile(await download.path());
    expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const linhas = bytes.toString("utf8").slice(1).trimEnd().split("\r\n");
    expect(linhas[0]).toMatch(/^indicador;nome;territorio;periodo;valor;/);
    expect(linhas.length).toBeGreaterThan(10);
  });
});
