// Página de comparação: escolha de indicadores na URL e tabelas lado a lado. Sem zod (navegador).
import type { IndicadorRecente, ValorNoMunicipio, ValorSerie } from "@/types/banco";

/** No máximo quatro séries lado a lado (guias de gráficos de governo). */
export const MAXIMO_COMPARADOS = 4;

const CODIGO = /^[a-z0-9_]{1,80}$/;

/**
 * Códigos pedidos na URL (?indicadores=a,b), mais um eventual "adicionar" (formulário sem
 * JavaScript). Mantém a ordem, descarta códigos inválidos e repetidos, e corta em quatro.
 */
export function codigosPedidos(indicadores?: string, adicionar?: string): string[] {
  const lista = [...(indicadores ?? "").split(","), adicionar ?? ""]
    .map((c) => c.trim())
    .filter((c) => CODIGO.test(c));
  return [...new Set(lista)].slice(0, MAXIMO_COMPARADOS);
}

/** Valor do parâmetro ?indicadores= para uma lista de códigos (undefined quando vazia). */
export const parametroIndicadores = (codigos: string[]) =>
  codigos.length > 0 ? codigos.join(",") : undefined;

export type LinhaConjunta = { periodo: string; valores: (ValorSerie | undefined)[] };

/**
 * Tabela conjunta por período, só quando todas as séries têm a mesma granularidade (senão os
 * períodos não se alinham e devolve null). Do mais recente para o mais antigo.
 */
export function tabelaConjunta(
  indicadores: Pick<IndicadorRecente, "granularidade">[],
  series: ValorSerie[][],
): LinhaConjunta[] | null {
  const primeira = indicadores[0];
  if (!primeira || indicadores.some((i) => i.granularidade !== primeira.granularidade)) return null;
  const periodos = [...new Set(series.flatMap((s) => s.map((v) => v.periodo)))].sort().reverse();
  return periodos.map((periodo) => ({
    periodo,
    valores: series.map((s) => s.find((v) => v.periodo === periodo)),
  }));
}

export type LinhaPorArea = {
  territorio_codigo: string;
  territorio_nome: string;
  valores: (ValorNoMunicipio | undefined)[];
};

/**
 * Valores mais recentes por área (urbana e rural primeiro, depois bairros em ordem alfabética),
 * uma coluna por indicador. Só entram os indicadores que têm algum valor por área.
 */
export function tabelaPorArea(
  codigos: string[],
  valores: ValorNoMunicipio[],
): { codigos: string[]; linhas: LinhaPorArea[] } {
  const comArea = codigos.filter((c) => valores.some((v) => v.indicador_codigo === c));
  const territorios = new Map<string, ValorNoMunicipio>();
  for (const v of valores) {
    if (comArea.includes(v.indicador_codigo)) territorios.set(v.territorio_codigo, v);
  }
  const ordem = (v: ValorNoMunicipio) =>
    v.territorio_nivel === "situacao" ? (v.territorio_codigo.endsWith("_urbana") ? 0 : 1) : 2;
  const linhas = [...territorios.values()]
    .sort(
      (a, b) => ordem(a) - ordem(b) || a.territorio_nome.localeCompare(b.territorio_nome, "pt-BR"),
    )
    .map((t) => ({
      territorio_codigo: t.territorio_codigo,
      territorio_nome: t.territorio_nome,
      valores: comArea.map((c) =>
        valores.find(
          (v) => v.indicador_codigo === c && v.territorio_codigo === t.territorio_codigo,
        ),
      ),
    }));
  return { codigos: comArea, linhas };
}
