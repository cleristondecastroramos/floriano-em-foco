import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";

import type { Eixo } from "@/lib/indicadores";
import { slugDoEixo } from "@/lib/temas";

/** Um passo da trilha. Sem `to`, é a página atual (sem link). */
export type PassoDaTrilha = {
  rotulo: string;
  to?: "/" | "/ips" | "/comparar";
  /** Tema: o passo leva à página do tema (/temas/…). */
  eixo?: Eixo;
};

/** Trilha de navegação ("breadcrumb"): Início › Tema › Página. */
export function Trilha({ passos }: { passos: PassoDaTrilha[] }) {
  return (
    <nav aria-label="Trilha de navegação" className="trilha">
      <ol>
        {passos.map((passo, i) => (
          <li key={`${passo.rotulo}-${i}`}>
            {i > 0 && <ChevronRight size={14} aria-hidden="true" className="trilha-seta" />}
            {passo.eixo ? (
              <Link to="/temas/$tema" params={{ tema: slugDoEixo(passo.eixo) }}>
                {passo.rotulo}
              </Link>
            ) : passo.to ? (
              <Link to={passo.to}>{passo.rotulo}</Link>
            ) : (
              <span aria-current="page">{passo.rotulo}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
