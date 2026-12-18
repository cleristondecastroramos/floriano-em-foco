// Página do indicador: filtro de período (na URL) e citação sugerida. Sem zod (vai para o navegador).
import { NOME_DO_SITE, URL_DO_SITE } from "@/lib/site";
import type { IndicadorRecente, ValorSerie } from "@/types/banco";

/** Anos com algum período na série, em ordem. */
export function anosDaSerie(serie: ValorSerie[]): number[] {
  return [...new Set(serie.map((v) => Number(v.periodo.slice(0, 4))))].sort((a, b) => a - b);
}

export type Intervalo = { de: number; ate: number };

/**
 * Intervalo de anos pedido na URL (?de=2015&ate=2020), limitado aos anos da série. Ano ausente
 * ou não inteiro vale o extremo da série; "de" maior que "ate" é trocado. Devolve null quando o
 * intervalo cobre a série inteira (sem filtro).
 */
export function intervaloPedido(
  anos: number[],
  de: number | undefined,
  ate: number | undefined,
): Intervalo | null {
  const primeiro = anos[0];
  const ultimo = anos.at(-1);
  if (primeiro === undefined || ultimo === undefined) return null;
  const ler = (ano: number | undefined, padrao: number) =>
    ano !== undefined && Number.isInteger(ano) ? Math.min(Math.max(ano, primeiro), ultimo) : padrao;
  let a = ler(de, primeiro);
  let b = ler(ate, ultimo);
  if (a > b) [a, b] = [b, a];
  return a === primeiro && b === ultimo ? null : { de: a, ate: b };
}

/** Valores da série dentro do intervalo (inclusive); sem intervalo, a série toda. */
export function filtrarPorPeriodo(serie: ValorSerie[], intervalo: Intervalo | null): ValorSerie[] {
  if (!intervalo) return serie;
  return serie.filter((v) => {
    const ano = Number(v.periodo.slice(0, 4));
    return ano >= intervalo.de && ano <= intervalo.ate;
  });
}

/**
 * Citação sugerida para quem usar o número: produtor e conjunto de dados de origem, e a página
 * deste painel. A data de acesso fica para quem cita preencher.
 */
export function citacaoSugerida(
  indicador: Pick<
    IndicadorRecente,
    "indicador_codigo" | "indicador_nome" | "fonte_orgao" | "fonte_nome" | "fonte_url"
  >,
): string {
  return (
    `${indicador.fonte_orgao}. ${indicador.fonte_nome}. Disponível em: ${indicador.fonte_url}. ` +
    `Organizado por ${NOME_DO_SITE} (projeto de extensão da UFPI): ${indicador.indicador_nome}, ` +
    `${URL_DO_SITE}/indicadores/${indicador.indicador_codigo}. Acesso em: [data da consulta].`
  );
}
