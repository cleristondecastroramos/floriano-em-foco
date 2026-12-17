import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  // Um QueryClient por requisição: um cliente global vazaria cache entre requisições SSR.
  // Os dados mudam no máximo uma vez por dia, então 5 minutos de cache são seguros.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 5 * 60_000, retry: 1 } },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // O TanStack Query controla a validade do cache, não o router.
    defaultPreloadStaleTime: 0,
  });

  // Envia ao navegador o cache montado no servidor; sem isso, cada página buscava os
  // mesmos dados de novo depois de carregar. Também envolve o app no QueryClientProvider.
  setupRouterSsrQueryIntegration({ router, queryClient });

  return router;
};
