import { defineConfig, devices } from "@playwright/test";

// Testes de ponta a ponta contra o build de produção (servidor Node do Nitro), lendo o banco
// real pela chave pública. Variáveis: SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY (ou .env).
const PORTA = 3100;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env["CI"],
  retries: process.env["CI"] ? 1 : 0,
  reporter: process.env["CI"] ? [["github"], ["list"]] : "list",
  use: {
    baseURL: `http://localhost:${PORTA}`,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "celular", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "npm run build && node --env-file-if-exists=.env .output/server/index.mjs",
    url: `http://localhost:${PORTA}/glossario`,
    env: { PORT: String(PORTA), NITRO_PRESET: "node-server" },
    reuseExistingServer: !process.env["CI"],
    timeout: 240_000,
  },
});
