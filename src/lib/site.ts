/** Endereço público do site, usado em links canônicos, Open Graph e no sitemap. */
export const URL_DO_SITE = "https://floriano-em-foco.vercel.app";

export const NOME_DO_SITE = "Dados Públicos Floriano/PI";

/** Cor da barra do navegador no celular: o papel (--cor-papel em src/design/tokens.css). */
export const COR_DO_TEMA_DO_NAVEGADOR = "#fbf9f4";

/**
 * Contato da equipe, no rodapé e na página Sobre os dados. Marcador até o mantenedor decidir
 * o endereço (decisão da Fase 0 do redesenho).
 */
export const CONTATO = "[PREENCHER]";

/** Dicionário de dados (definição, fórmula e origem de cada indicador), no repositório público. */
export const URL_DICIONARIO =
  "https://github.com/cleristondecastroramos/floriano-em-foco/blob/main/docs/dicionario-de-dados.md";

/** Imagem de compartilhamento (1200 × 630), em public/. */
export const IMAGEM_DE_COMPARTILHAMENTO = "/compartilhar.png";

type Pagina = {
  titulo: string;
  descricao: string;
  /** Caminho canônico, sem parâmetros (ex.: "/glossario"). */
  caminho: string;
  tipo?: "website" | "article";
};

/** Metadados de uma página: título, descrição, link canônico, Open Graph e Twitter. */
export function metaDaPagina({ titulo, descricao, caminho, tipo = "website" }: Pagina) {
  const tituloCompleto = titulo === NOME_DO_SITE ? titulo : `${titulo} · ${NOME_DO_SITE}`;
  const url = `${URL_DO_SITE}${caminho}`;
  const imagem = `${URL_DO_SITE}${IMAGEM_DE_COMPARTILHAMENTO}`;
  return {
    meta: [
      { title: tituloCompleto },
      { name: "description", content: descricao },
      { property: "og:site_name", content: NOME_DO_SITE },
      { property: "og:locale", content: "pt_BR" },
      { property: "og:title", content: tituloCompleto },
      { property: "og:description", content: descricao },
      { property: "og:type", content: tipo },
      { property: "og:url", content: url },
      { property: "og:image", content: imagem },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      {
        property: "og:image:alt",
        content:
          "Dados Públicos Floriano/PI: dados públicos de saúde, educação, assistência social, economia, saneamento, meio ambiente, conectividade e participação eleitoral",
      },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: url }],
  };
}
