import { Link } from "@tanstack/react-router";

import { SeloTema } from "@/components/tema";
import {
  comUnidade,
  formatarData,
  formatarPeriodo,
  formatarValor,
  unidadeColada,
  type IndicadorRecente,
  type ValorSerie,
} from "@/lib/indicadores";
import { estiloDoEixo } from "@/lib/temas";
import { regraVariacao } from "@/lib/titulos";

function valorComUnidade(i: IndicadorRecente) {
  return unidadeColada(i.unidade)
    ? comUnidade(formatarValor(i), i.unidade)
    : `${formatarValor(i)} ${i.unidade}`;
}

/**
 * Número de destaque: valor mais recente, variação calculada da série (regraVariacao), período
 * e fonte. Sem série carregada, a variação fica em branco; sem valor anterior, isso é dito.
 */
export function CartaoDestaque({
  indicador: d,
  serie,
  comTema = true,
}: {
  indicador: IndicadorRecente;
  serie: ValorSerie[] | undefined;
  comTema?: boolean;
}) {
  const variacao = serie
    ? regraVariacao({
        serie,
        granularidade: d.granularidade,
        casasDecimais: d.casas_decimais,
        unidade: d.unidade,
      })
    : null;
  return (
    <li className="destaque" style={estiloDoEixo(d.eixo)}>
      {comTema && <SeloTema eixo={d.eixo} />}
      <h3>
        <Link to="/indicadores/$codigo" params={{ codigo: d.indicador_codigo }}>
          {d.indicador_nome}
        </Link>
      </h3>
      <p className="destaque-valor">{valorComUnidade(d)}</p>
      <p className="destaque-variacao">
        {variacao ? variacao.texto : serie ? "Sem valor anterior publicado para comparar." : null}
      </p>
      <dl className="destaque-meta">
        <div>
          <dt>Período:</dt>
          <dd>{formatarPeriodo(d.periodo, d.granularidade)}</dd>
        </div>
        <div>
          <dt>Atualizado em:</dt>
          <dd>
            <time dateTime={d.atualizado_em}>{formatarData(d.atualizado_em)}</time>
          </dd>
        </div>
        <div>
          <dt>Fonte:</dt>
          <dd>
            <a href={d.fonte_url} target="_blank" rel="noreferrer">
              {d.fonte_orgao}
              <span className="sr-only"> (abre em nova aba)</span>
            </a>
          </dd>
        </div>
      </dl>
    </li>
  );
}
