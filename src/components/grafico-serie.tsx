import { useEffect, useId, useRef, useState } from "react";

import { anosDoEixo, descreverSerie, escalaVertical, trechosContinuos } from "@/lib/serie";
import type { Granularidade, ValorSerie } from "@/types/banco";

type Props = {
  serie: ValorSerie[];
  granularidade: Granularidade;
  casasDecimais: number;
  unidade: string;
  titulo: string;
  /** Linha de referência (ex.: mínimo legal), com rótulo curto escrito junto da linha. */
  referencia?: { valor: number; rotulo: string } | undefined;
};

const ALTURA = 280;
const MARGEM = { topo: 24, direita: 20, base: 34, esquerda: 64 } as const;

/** Largura real do contêiner, para o texto do gráfico não encolher no celular. */
function useLargura(padrao: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [largura, setLargura] = useState(padrao);
  useEffect(() => {
    const elemento = ref.current;
    if (!elemento || typeof ResizeObserver === "undefined") return;
    const observador = new ResizeObserver(([entrada]) => {
      if (entrada) setLargura(Math.max(280, Math.round(entrada.contentRect.width)));
    });
    observador.observe(elemento);
    return () => observador.disconnect();
  }, []);
  return [ref, largura] as const;
}

function formatar(valor: number, casas: number) {
  return valor.toLocaleString("pt-BR", {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
}

/** Valor do último ponto escrito junto dele: "26,17%" ou "64.614". */
function rotuloDoValor(valor: number, casas: number, unidade: string) {
  const numero = formatar(valor, casas);
  if (unidade === "%") return `${numero}%`;
  if (unidade === "R$") return `R$ ${numero}`;
  return numero;
}

/**
 * Gráfico de linha da série histórica, em SVG, sempre com o eixo vertical a partir de zero.
 * Rótulo direto no último ponto (sem legenda) e, se houver, linha de referência rotulada.
 */
export function GraficoSerie({
  serie,
  granularidade,
  casasDecimais,
  unidade,
  titulo,
  referencia,
}: Props) {
  const [ref, largura] = useLargura(720);
  const idTitulo = useId();
  const idDescricao = useId();
  const trechos = trechosContinuos(serie, granularidade);
  const pontos = trechos.flat();
  const primeiro = pontos[0];
  const ultimo = pontos.at(-1);
  if (!primeiro || !ultimo) return null;

  const marcasY = escalaVertical(Math.max(...pontos.map((p) => p.valor), referencia?.valor ?? 0));
  const topo = marcasY.at(-1) ?? 1;
  const larguraUtil = largura - MARGEM.esquerda - MARGEM.direita;
  const alturaUtil = ALTURA - MARGEM.topo - MARGEM.base;
  const inicio = primeiro.indice;
  const fim = Math.max(ultimo.indice, inicio + 1);
  const x = (indice: number) =>
    MARGEM.esquerda + ((indice - inicio) / (fim - inicio)) * larguraUtil;
  const y = (valor: number) => MARGEM.topo + alturaUtil - (valor / topo) * alturaUtil;
  const anoInicial = Math.floor(inicio / 12);
  const anoFinal = Math.floor(ultimo.indice / 12);
  const anos = anosDoEixo(anoInicial, anoFinal, Math.floor(larguraUtil / 56));
  const marcarPontos = pontos.length <= 40;

  return (
    <div ref={ref} className="chart">
      <svg
        width={largura}
        height={ALTURA}
        viewBox={`0 0 ${largura} ${ALTURA}`}
        role="img"
        aria-labelledby={`${idTitulo} ${idDescricao}`}
      >
        <title id={idTitulo}>{titulo}</title>
        <desc id={idDescricao}>{descreverSerie(serie, granularidade, casasDecimais, unidade)}</desc>
        <g aria-hidden="true">
          {marcasY.map((marca) => (
            <g key={marca}>
              <line
                className="chart-grid"
                x1={MARGEM.esquerda}
                x2={largura - MARGEM.direita}
                y1={y(marca)}
                y2={y(marca)}
              />
              <text
                className="chart-label"
                x={MARGEM.esquerda - 8}
                y={y(marca)}
                textAnchor="end"
                dominantBaseline="middle"
              >
                {formatar(marca, marca % 1 === 0 ? 0 : 1)}
              </text>
            </g>
          ))}
          {anos.map((ano) => {
            const posicao = x(Math.max(ano * 12, inicio));
            return (
              <text
                key={ano}
                className="chart-label"
                x={posicao}
                y={ALTURA - 10}
                textAnchor="middle"
              >
                {ano}
              </text>
            );
          })}
          {trechos.map((trecho) =>
            trecho.length > 1 ? (
              <polyline
                key={trecho[0]?.periodo}
                className="chart-line"
                points={trecho.map((p) => `${x(p.indice)},${y(p.valor)}`).join(" ")}
              />
            ) : null,
          )}
          {pontos.map((p) =>
            marcarPontos || trechos.some((t) => t.length === 1 && t[0] === p) ? (
              <circle
                key={p.periodo}
                className="chart-point"
                cx={x(p.indice)}
                cy={y(p.valor)}
                r={3.5}
              />
            ) : null,
          )}
          <line
            className="chart-base"
            x1={MARGEM.esquerda}
            x2={largura - MARGEM.direita}
            y1={y(0)}
            y2={y(0)}
          />
          {referencia && (
            <g>
              <line
                className="chart-referencia"
                x1={MARGEM.esquerda}
                x2={largura - MARGEM.direita}
                y1={y(referencia.valor)}
                y2={y(referencia.valor)}
              />
              <text
                className="chart-referencia-rotulo"
                x={MARGEM.esquerda + 6}
                y={y(referencia.valor) + 16}
              >
                {referencia.rotulo}
              </text>
            </g>
          )}
          <text
            className="chart-label-direto"
            x={x(ultimo.indice)}
            y={y(ultimo.valor) - 12}
            textAnchor="end"
          >
            {rotuloDoValor(ultimo.valor, casasDecimais, unidade)}
          </text>
          <circle
            className="chart-point chart-point-last"
            cx={x(ultimo.indice)}
            cy={y(ultimo.valor)}
            r={5}
          />
        </g>
      </svg>
    </div>
  );
}
