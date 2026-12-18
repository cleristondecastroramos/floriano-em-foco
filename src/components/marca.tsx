import { Link } from "@tanstack/react-router";

import { NOME_DO_SITE } from "@/lib/site";

/**
 * Marca "Dados Públicos Floriano/PI", com "Dados" de maior peso. Leva ao início.
 * O nome acessível começa pelo texto visível (WCAG 2.5.3) e acrescenta "início".
 */
export function Marca() {
  return (
    <Link to="/" className="marca" aria-label={`${NOME_DO_SITE}, início`}>
      <span className="marca-dados">Dados</span>{" "}
      <span className="marca-resto">
        <span>Públicos</span> <span>Floriano/PI</span>
      </span>
    </Link>
  );
}
