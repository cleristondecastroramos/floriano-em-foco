import { render } from "@testing-library/react";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";
import type { ReactNode } from "react";

/** Renderiza um componente dentro de um roteador mínimo, para componentes que usam <Link>. */
export async function renderizarComRotas(ui: ReactNode) {
  const raiz = createRootRoute({ component: () => <>{ui}</> });
  const router = createRouter({
    routeTree: raiz,
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  await router.load();
  return render(<RouterProvider router={router} />);
}
