import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";

/** Um passo da trilha. Sem `to`, é a página atual (sem link). */
export type PassoDaTrilha = {
  rotulo: string;
  to?: "/" | "/ips";
  /** Tema, para o passo que leva à página do tema (/?eixo=). */
  eixo?: string;
};

/** Trilha de navegação ("breadcrumb"): Início › Tema › Página. */
export function Trilha({ passos }: { passos: PassoDaTrilha[] }) {
  return (
    <nav aria-label="Trilha de navegação" className="trilha">
      <ol>
        {passos.map((passo, i) => (
          <li key={`${passo.rotulo}-${i}`}>
            {i > 0 && <ChevronRight size={14} aria-hidden="true" className="trilha-seta" />}
            {passo.to ? (
              <Link to={passo.to} search={passo.eixo ? { eixo: passo.eixo } : {}}>
                {passo.rotulo}
              </Link>
            ) : (
              <span aria-current="page">{passo.rotulo}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
