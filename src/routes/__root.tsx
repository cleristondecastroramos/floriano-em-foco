import type { QueryClient } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useRef, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { carregarGoatCounter, contarPagina, deveMedir } from "@/lib/acessos";
import { EstadoErro } from "@/components/estados";

function NotFoundComponent() {
  return (
    <main
      id="conteudo"
      tabIndex={-1}
      className="flex min-h-[60vh] items-center justify-center bg-background px-4"
    >
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Página não encontrada</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          A página que você procura não existe ou foi movida.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Voltar ao início
          </Link>
        </div>
      </div>
    </main>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <main id="conteudo" tabIndex={-1} className="min-h-[60vh] bg-background">
      <EstadoErro
        titulo="Não foi possível carregar a página"
        descricao="Ocorreu um erro. Tente novamente ou volte ao início."
        aoTentarNovamente={() => {
          void router.invalidate();
          reset();
        }}
      />
    </main>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Cada rota define o próprio head() com metaDaPagina() (src/lib/site.ts): título,
    // descrição, canônico e Open Graph. A raiz só tem o mínimo para a página 404.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Floriano em Foco" },
      { name: "description", content: "Indicadores públicos de Floriano-PI." },
      { name: "theme-color", content: "#2f5d4f" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

/** Ao trocar de página, leva o foco ao conteúdo, para leitores de tela anunciarem a mudança. */
function useFocoAoNavegar() {
  // resolvedLocation só muda depois que a nova página termina de carregar e renderizar.
  const caminho = useRouterState({ select: (s) => s.resolvedLocation?.pathname });
  const anterior = useRef(caminho);
  useEffect(() => {
    if (anterior.current === caminho) return;
    anterior.current = caminho;
    document.getElementById("conteudo")?.focus();
  }, [caminho]);
}

/** Conta cada página vista (só no endereço público e com o GoatCounter configurado). */
function useMedicaoDeAcessos() {
  const caminho = useRouterState({ select: (s) => s.resolvedLocation?.pathname });
  useEffect(() => {
    if (!caminho || !deveMedir(window.location.hostname)) return;
    carregarGoatCounter();
    contarPagina(caminho);
  }, [caminho]);
}

function RootComponent() {
  useFocoAoNavegar();
  useMedicaoDeAcessos();

  return (
    <>
      <a href="#conteudo" className="skip-link">
        Pular para o conteúdo
      </a>
      <header className="site-header">
        <div className="site-header-inner">
          <Link to="/" className="brand">
            Floriano <span>em Foco</span>
          </Link>
          <nav aria-label="Principal">
            <ul className="site-nav">
              <li>
                <Link to="/" activeOptions={{ exact: true, includeSearch: false }}>
                  Indicadores
                </Link>
              </li>
              <li>
                <Link to="/mapa" activeOptions={{ includeSearch: false }}>
                  Mapa
                </Link>
              </li>
              <li>
                <Link to="/fontes">Sobre os dados</Link>
              </li>
              <li>
                <Link to="/glossario">Glossário</Link>
              </li>
            </ul>
          </nav>
        </div>
      </header>
      <Outlet />
      <footer className="site-footer">
        <p>
          Projeto de extensão da UFPI (CST em Gestão de Dados, Polo de Floriano). Números de fontes
          oficiais e públicas, sem dados pessoais.
        </p>
        <p>
          <Link to="/fontes">Sobre os dados</Link> · <Link to="/situacao">Situação dos dados</Link>{" "}
          · <Link to="/metodologia">Metodologia</Link> · <Link to="/glossario">Glossário</Link> ·{" "}
          <Link to="/privacidade">Privacidade</Link>
        </p>
      </footer>
    </>
  );
}
