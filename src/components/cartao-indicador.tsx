import { Link } from "@tanstack/react-router";

import {
  formatarData,
  formatarPeriodo,
  formatarValor,
  comUnidade,
  unidadeColada,
  type IndicadorRecente,
} from "@/lib/indicadores";

/** Card de resumo: valor mais recente com período, fonte e data de atualização. */
export function CartaoIndicador({ indicador }: { indicador: IndicadorRecente }) {
  const periodo = formatarPeriodo(indicador.periodo, indicador.granularidade);
  const temValor = indicador.situacao === "ok";

  return (
    <article className="indicator-card">
      <div className="card-heading">
        <h3>
          <Link
            to="/indicadores/$codigo"
            params={{ codigo: indicador.indicador_codigo }}
            className="card-link"
          >
            {indicador.indicador_nome}
          </Link>
        </h3>
        <span className="year">
          <span className="sr-only">Período de referência: </span>
          {periodo}
        </span>
      </div>
      <p className="indicator-value">
        {temValor && unidadeColada(indicador.unidade)
          ? comUnidade(formatarValor(indicador), indicador.unidade)
          : formatarValor(indicador)}
        {temValor && !unidadeColada(indicador.unidade) && <span>{indicador.unidade}</span>}
      </p>
      {indicador.situacao === "suprimido" && (
        <p className="indicator-note">
          A fonte não divulga este número para proteger o sigilo de pessoas.
        </p>
      )}
      <dl className="indicator-source">
        <div>
          <dt>Fonte:</dt>
          <dd>
            {indicador.exemplo ? (
              <strong>Dado de exemplo (fictício)</strong>
            ) : (
              <a href={indicador.fonte_url} target="_blank" rel="noreferrer">
                {indicador.fonte_nome}
                <span className="sr-only"> (abre em nova aba)</span>
              </a>
            )}
          </dd>
        </div>
        <div>
          <dt>Atualizado em:</dt>
          <dd>
            <time dateTime={indicador.atualizado_em}>{formatarData(indicador.atualizado_em)}</time>
          </dd>
        </div>
      </dl>
    </article>
  );
}
