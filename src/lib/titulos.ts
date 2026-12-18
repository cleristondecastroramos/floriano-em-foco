/**
 * Títulos de gráfico calculados a partir dos dados.
 *
 * Um título só afirma o que a série sustenta. Cada regra devolve `null` quando os dados não
 * bastam para a afirmação (série curta, último período sem valor, lacunas) e o gráfico usa então
 * o título neutro, com o nome do indicador. Cada regra tem teste em src/test/titulos.test.ts.
 * Textos novos de destaque entram aqui, como regra testada, ou são revisados pelo mantenedor.
 */
import { comUnidade, formatarPeriodo } from "@/lib/indicadores";
import { periodosSemDado } from "@/lib/serie";
import type { Granularidade, ValorSerie } from "@/types/banco";

export type ContextoDoTitulo = {
  serie: ValorSerie[];
  granularidade: Granularidade;
  casasDecimais: number;
  unidade: string;
  /** Quem pratica a ação no título, ex.: "Floriano". */
  sujeito?: string;
};

/** Mínimo exigido em lei para um indicador, com a frase usada no título. */
export type MinimoLegal = {
  valor: number;
  /** Verbo e complemento: "Floriano aplicou mais que o mínimo de 25% em educação". */
  verbo: string;
  complemento: string;
  /** Rótulo curto da linha de referência no gráfico (até cerca de 50 caracteres). */
  rotulo: string;
  /** Norma que fixa o mínimo. */
  base: string;
};

/**
 * Mínimos legais por indicador. Só entram mínimos fixos em todo o período da série: o de
 * remuneração do Fundeb mudou de 60% para 70% em 2021 e por isso não está aqui.
 */
export const MINIMOS_LEGAIS: Readonly<Record<string, MinimoLegal>> = {
  siope_mde: {
    valor: 25,
    verbo: "aplicou",
    complemento: "em educação",
    rotulo: "mínimo legal: 25%",
    base: "Constituição Federal, art. 212",
  },
};

export type RegraDeTitulo = "minimo_legal" | "maior_da_serie" | "menor_da_serie" | "variacao";

export type TituloCalculado = { texto: string; regra: RegraDeTitulo };

type Ponto = { periodo: string; valor: number };

function arredondar(valor: number, casas: number) {
  const fator = 10 ** casas;
  return Math.round(valor * fator) / fator;
}

function numero(valor: number, ctx: ContextoDoTitulo) {
  const texto = valor.toLocaleString("pt-BR", {
    minimumFractionDigits: ctx.casasDecimais,
    maximumFractionDigits: ctx.casasDecimais,
  });
  return comUnidade(texto, ctx.unidade);
}

function periodo(p: string, ctx: ContextoDoTitulo) {
  return formatarPeriodo(p, ctx.granularidade);
}

function ordenada(serie: ValorSerie[]) {
  return [...serie].sort((a, b) => a.periodo.localeCompare(b.periodo));
}

/** Pontos com valor publicado, em ordem, com o valor arredondado como aparece na tela. */
function pontos(ctx: ContextoDoTitulo): Ponto[] {
  return ordenada(ctx.serie)
    .filter((v) => v.situacao === "ok" && v.valor !== null)
    .map((v) => ({ periodo: v.periodo, valor: arredondar(v.valor as number, ctx.casasDecimais) }));
}

/** O período mais recente da série tem valor publicado? Sem isso, nada se afirma sobre "agora". */
function ultimoTemValor(ctx: ContextoDoTitulo) {
  const ultimo = ordenada(ctx.serie).at(-1);
  return ultimo !== undefined && ultimo.situacao === "ok" && ultimo.valor !== null;
}

function nomeDosPeriodos(granularidade: Granularidade) {
  return { anual: "anos", mensal: "meses", bienal: "edições" }[granularidade];
}

function listar(itens: string[]) {
  if (itens.length <= 1) return itens.join("");
  return `${itens.slice(0, -1).join(", ")} e ${itens.at(-1)}`;
}

/**
 * Regra 1, mínimo legal. Exige a série completa (todo período com valor, sem lacuna), porque
 * afirma algo sobre "todos os anos". Três saídas:
 * - todos acima do mínimo: "Floriano aplicou mais que o mínimo de 25% em educação em todos os
 *   anos desde 2008";
 * - nenhum abaixo, algum igual: "… pelo menos o mínimo de 25% …";
 * - algum abaixo: "Floriano ficou abaixo do mínimo de 25% em educação em 2 dos 18 anos (2010 e
 *   2015)" (os períodos são listados quando são até três).
 */
export function regraMinimoLegal(
  ctx: ContextoDoTitulo,
  minimo: MinimoLegal,
): TituloCalculado | null {
  const lista = pontos(ctx);
  const primeiro = lista[0];
  if (lista.length < 2 || !primeiro) return null;
  if (lista.length !== ctx.serie.length) return null;
  if (periodosSemDado(ctx.serie, ctx.granularidade) > 0) return null;

  const sujeito = ctx.sujeito ?? "Floriano";
  const limite = numero(minimo.valor, { ...ctx, casasDecimais: minimo.valor % 1 === 0 ? 0 : 2 });
  const abaixo = lista.filter((p) => p.valor < minimo.valor);
  const desde = periodo(primeiro.periodo, ctx);
  const todos = `em todos os ${nomeDosPeriodos(ctx.granularidade)} desde ${desde}`;

  if (abaixo.length === 0) {
    const igual = lista.some((p) => p.valor === minimo.valor);
    const quanto = igual ? `pelo menos o mínimo de ${limite}` : `mais que o mínimo de ${limite}`;
    return {
      regra: "minimo_legal",
      texto: `${sujeito} ${minimo.verbo} ${quanto} ${minimo.complemento} ${todos}`,
    };
  }

  const quais =
    abaixo.length <= 3 ? ` (${listar(abaixo.map((p) => periodo(p.periodo, ctx)))})` : "";
  return {
    regra: "minimo_legal",
    texto: `${sujeito} ficou abaixo do mínimo de ${limite} ${minimo.complemento} em ${abaixo.length} dos ${lista.length} ${nomeDosPeriodos(ctx.granularidade)}${quais}`,
  };
}

/**
 * Regra 2, maior ou menor valor da série. Exige pelo menos três valores, o último período com
 * valor e o último valor estritamente maior (ou menor) que todos os anteriores, como aparecem na
 * tela. Empate não vira recorde.
 */
export function regraExtremo(ctx: ContextoDoTitulo): TituloCalculado | null {
  if (!ultimoTemValor(ctx)) return null;
  const lista = pontos(ctx);
  const ultimo = lista.at(-1);
  const primeiro = lista[0];
  if (lista.length < 3 || !ultimo || !primeiro) return null;
  const anteriores = lista.slice(0, -1).map((p) => p.valor);
  const quando = periodo(ultimo.periodo, ctx);
  const inicio = periodo(primeiro.periodo, ctx);
  const valor = numero(ultimo.valor, ctx);

  if (anteriores.every((v) => ultimo.valor > v)) {
    return {
      regra: "maior_da_serie",
      texto: `${valor} em ${quando}, o maior valor da série, que começa em ${inicio}`,
    };
  }
  if (anteriores.every((v) => ultimo.valor < v)) {
    return {
      regra: "menor_da_serie",
      texto: `${valor} em ${quando}, o menor valor da série, que começa em ${inicio}`,
    };
  }
  return null;
}

/**
 * Regra 3, variação entre os dois últimos valores publicados. Exige o último período com valor.
 * Valores iguais na tela viram "ficou em", nunca "subiu" ou "caiu".
 */
export function regraVariacao(ctx: ContextoDoTitulo): TituloCalculado | null {
  if (!ultimoTemValor(ctx)) return null;
  const lista = pontos(ctx);
  const ultimo = lista.at(-1);
  const anterior = lista.at(-2);
  if (!ultimo || !anterior) return null;
  const de = periodo(anterior.periodo, ctx);
  const para = periodo(ultimo.periodo, ctx);

  if (ultimo.valor === anterior.valor) {
    return { regra: "variacao", texto: `Ficou em ${numero(ultimo.valor, ctx)} em ${de} e ${para}` };
  }
  const verbo = ultimo.valor > anterior.valor ? "Subiu" : "Caiu";
  return {
    regra: "variacao",
    texto: `${verbo} de ${numero(anterior.valor, ctx)} em ${de} para ${numero(ultimo.valor, ctx)} em ${para}`,
  };
}

/**
 * Título do gráfico: a primeira regra que se aplica, nesta ordem: mínimo legal (se houver),
 * maior ou menor da série, variação. Sem regra aplicável, `null` (o gráfico usa o nome do
 * indicador).
 */
export function tituloCalculado(
  ctx: ContextoDoTitulo,
  minimo?: MinimoLegal,
): TituloCalculado | null {
  return (minimo ? regraMinimoLegal(ctx, minimo) : null) ?? regraExtremo(ctx) ?? regraVariacao(ctx);
}

/** Subtítulo com medida, lugar e período: "Unidade: % · Floriano (PI) · 2008 a 2025". */
export function subtituloDoGrafico(ctx: ContextoDoTitulo): string | null {
  const lista = pontos(ctx);
  const primeiro = lista[0];
  const ultimo = lista.at(-1);
  if (!primeiro || !ultimo) return null;
  const inicio = periodo(primeiro.periodo, ctx);
  const fim = periodo(ultimo.periodo, ctx);
  const intervalo = inicio === fim ? inicio : `${inicio} a ${fim}`;
  return `Unidade: ${ctx.unidade} · Floriano (PI) · ${intervalo}`;
}
