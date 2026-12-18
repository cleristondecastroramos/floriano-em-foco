import { createFileRoute } from "@tanstack/react-router";

import { listarIndicadores } from "@/lib/indicadores.functions";
import { eixos } from "@/lib/indicadores";
import { IPS_PUBLICADO } from "@/lib/ips";
import { slugDoEixo } from "@/lib/temas";
import { URL_DO_SITE } from "@/lib/site";

const paginasFixas = [
  "/",
  "/mapa",
  "/fontes",
  "/situacao",
  "/metodologia",
  "/glossario",
  "/privacidade",
  // O IPS só entra quando a publicação está ligada.
  ...(IPS_PUBLICADO ? ["/ips"] : []),
];

/** Sitemap com as páginas fixas, uma por tema e uma por indicador publicado. */
export function gerarSitemap(codigos: string[]): string {
  const caminhos = [
    ...paginasFixas,
    ...eixos.map((e) => `/temas/${slugDoEixo(e.id)}`),
    ...codigos.map((c) => `/indicadores/${c}`),
  ];
  const urls = caminhos.map((c) => `  <url><loc>${URL_DO_SITE}${c}</loc></url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const indicadores = await listarIndicadores();
        const codigos = [
          ...new Set(indicadores.filter((i) => !i.exemplo).map((i) => i.indicador_codigo)),
        ];
        return new Response(gerarSitemap(codigos), {
          headers: {
            "content-type": "application/xml; charset=utf-8",
            "cache-control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
