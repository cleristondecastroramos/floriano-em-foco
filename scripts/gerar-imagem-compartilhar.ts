// Gera public/compartilhar.png (1200 × 630) a partir de scripts/imagem-compartilhar.html.
// Uso: node scripts/gerar-imagem-compartilhar.ts (precisa do Chromium do Playwright).
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

import { chromium } from "@playwright/test";

const navegador = await chromium.launch();
const pagina = await navegador.newPage({ viewport: { width: 1200, height: 630 } });
await pagina.goto(pathToFileURL(resolve("scripts/imagem-compartilhar.html")).href);
await pagina.screenshot({ path: "public/compartilhar.png" });
await navegador.close();
console.log("public/compartilhar.png gerada");
