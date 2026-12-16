import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import tsConfigPaths from "vite-tsconfig-paths";

// O Nitro detecta o ambiente de deploy: no Vercel (variável VERCEL definida) usa o preset
// "vercel"; localmente gera um servidor Node em .output/. Para forçar um preset, use
// NITRO_PRESET=<nome> no ambiente de build.
export default defineConfig({
  resolve: {
    dedupe: ["react", "react-dom", "@tanstack/react-query", "@tanstack/query-core"],
  },
  plugins: [
    tailwindcss(),
    tsConfigPaths({ projects: ["./tsconfig.json"] }),
    // src/server.ts envolve a entrada SSR do TanStack Start com a página de erro.
    tanstackStart({ server: { entry: "server" } }),
    nitro(),
    viteReact(),
  ],
});
