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
import { ArrowUp } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";

import appCss from "../styles.css?url";
import { carregarGoatCounter, contarPagina, deveMedir } from "@/lib/acessos";
import { EstadoErro } from "@/components/estados";
import { Cabecalho } from "@/components/cabecalho";
import { Rodape } from "@/components/rodape";
import { COR_DO_TEMA_DO_NAVEGADOR, NOME_DO_SITE } from "@/lib/site";

function NotFoundComponent() {
  return (
    <main
      id="conteudo"
      tabIndex={-1}
      className="flex min-h-[60vh] items-center justify-center bg-background px-4"
    >
      <div className="max-w-md text-center">
        <p className="eyebrow">Erro 404</p>
        <h1 className="page-title">Página não encontrada</h1>
        <p className="page-description">A página que você procura não existe ou foi movida.</p>
        <div className="mt-6">
          <Link to="/" className={buttonVariants()}>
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
      { title: NOME_DO_SITE },
      { name: "description", content: "Dados públicos de Floriano (PI), com fonte e data." },
      { name: "theme-color", content: COR_DO_TEMA_DO_NAVEGADOR },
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
      <Cabecalho />
      <Outlet />
      <p className="voltar-ao-topo">
        <a href="#topo">
          <ArrowUp size={16} aria-hidden="true" />
          Voltar ao topo
        </a>
      </p>
      <Rodape />
    </>
  );
}
