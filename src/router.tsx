import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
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

  return router;
};
