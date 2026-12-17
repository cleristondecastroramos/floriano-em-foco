import { comUnidade, formatarPeriodo } from "@/lib/indicadores";
import type { Granularidade, ValorSerie } from "@/types/banco";

/** Funções puras sobre séries históricas, usadas pelo gráfico, pelo resumo e pelos testes. */

export type Ponto = { periodo: string; valor: number; indice: number };

/** Posição do período no tempo, em meses (anual e bienal usam o mês de janeiro). */
export function indiceDoPeriodo(periodo: string): number {
  const [ano, mes] = periodo.split("-").map(Number);
  return (ano ?? 0) * 12 + ((mes ?? 1) - 1);
}

/** Distância, em meses, entre dois períodos seguidos da série. */
const PASSO: Record<Granularidade, number> = { mensal: 1, anual: 12, bienal: 24 };
const passo = (granularidade: Granularidade) => PASSO[granularidade];

/** Pontos com valor, em ordem de período. */
export function pontosComValor(serie: ValorSerie[]): Ponto[] {
  return serie
    .filter((v): v is ValorSerie & { valor: number } => v.situacao === "ok" && v.valor !== null)
    .map((v) => ({ periodo: v.periodo, valor: v.valor, indice: indiceDoPeriodo(v.periodo) }))
    .sort((a, b) => a.indice - b.indice);
}

/**
 * Trechos contínuos da série. Um período sem dado (ausente, suprimido ou indisponível)
 * interrompe a linha, para o gráfico não sugerir um valor que a fonte não publicou.
 */
export function trechosContinuos(serie: ValorSerie[], granularidade: Granularidade): Ponto[][] {
  const trechos: Ponto[][] = [];
  for (const ponto of pontosComValor(serie)) {
    const atual = trechos.at(-1);
    const anterior = atual?.at(-1);
    if (atual && anterior && ponto.indice - anterior.indice === passo(granularidade)) {
      atual.push(ponto);
    } else {
      trechos.push([ponto]);
    }
  }
  return trechos;
}

/** Quantidade de períodos esperados entre o primeiro e o último dado que não têm valor. */
export function periodosSemDado(serie: ValorSerie[], granularidade: Granularidade): number {
  const pontos = pontosComValor(serie);
  const primeiro = pontos[0];
  const ultimo = pontos.at(-1);
  if (!primeiro || !ultimo) return 0;
  const esperados = (ultimo.indice - primeiro.indice) / passo(granularidade) + 1;
  return esperados - pontos.length;
}

export type ResumoSerie = {
  primeiro: Ponto;
  ultimo: Ponto;
  minimo: Ponto;
  maximo: Ponto;
  quantidade: number;
};

export function resumirSerie(serie: ValorSerie[]): ResumoSerie | null {
  const pontos = pontosComValor(serie);
  const [primeiro] = pontos;
  const ultimo = pontos.at(-1);
  if (!primeiro || !ultimo) return null;
  let minimo = primeiro;
  let maximo = primeiro;
  for (const p of pontos) {
    if (p.valor < minimo.valor) minimo = p;
    if (p.valor > maximo.valor) maximo = p;
  }
  return { primeiro, ultimo, minimo, maximo, quantidade: pontos.length };
}

/** Topo "redondo" do eixo e marcas (1, 2, 2,5 ou 5 × 10ⁿ), sempre a partir de zero. */
export function escalaVertical(maximo: number, marcasDesejadas = 5): number[] {
  if (!(maximo > 0)) return [0, 1];
  const bruto = maximo / marcasDesejadas;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const fator = [1, 2, 2.5, 5, 10].find((f) => f * potencia >= bruto) ?? 10;
  const intervalo = fator * potencia;
  const topo = Math.ceil(maximo / intervalo) * intervalo;
  const marcas: number[] = [];
  for (let v = 0; v <= topo + intervalo / 2; v += intervalo) marcas.push(Number(v.toPrecision(12)));
  return marcas;
}

/** Anos a marcar no eixo horizontal, no máximo `maximo` marcas. */
export function anosDoEixo(primeiroAno: number, ultimoAno: number, maximo: number): number[] {
  const total = ultimoAno - primeiroAno + 1;
  const intervalo =
    [1, 2, 5, 10, 20].find((i) => Math.ceil(total / i) <= Math.max(maximo, 2)) ?? 50;
  const inicio = Math.ceil(primeiroAno / intervalo) * intervalo;
  const anos: number[] = [];
  for (let a = inicio; a <= ultimoAno; a += intervalo) anos.push(a);
  if (anos.length === 0) anos.push(primeiroAno);
  return anos;
}

function formatar(valor: number, casas: number) {
  return valor.toLocaleString("pt-BR", {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
}

/** Texto que descreve o gráfico para quem não o vê (leitor de tela). */
export function descreverSerie(
  serie: ValorSerie[],
  granularidade: Granularidade,
  casas: number,
  unidade: string,
): string {
  const resumo = resumirSerie(serie);
  if (!resumo) return "Sem valores publicados.";
  const p = (periodo: string) => formatarPeriodo(periodo, granularidade);
  const v = (valor: number) => comUnidade(formatar(valor, casas), unidade);
  return (
    `Série de ${p(resumo.primeiro.periodo)} a ${p(resumo.ultimo.periodo)}, com ${resumo.quantidade} valores. ` +
    `Primeiro valor: ${v(resumo.primeiro.valor)}. Último valor: ${v(resumo.ultimo.valor)}. ` +
    `Menor valor: ${v(resumo.minimo.valor)}, em ${p(resumo.minimo.periodo)}. ` +
    `Maior valor: ${v(resumo.maximo.valor)}, em ${p(resumo.maximo.periodo)}.`
  );
}
