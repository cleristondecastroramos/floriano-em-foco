// Consultas às tabelas do SIDRA (API de agregados v3 do IBGE) usadas pelas fontes de economia.
// Documentação: https://servicodados.ibge.gov.br/api/docs/agregados?versao=3
// Todas as consultas são de Floriano (N6[2203909]); a resposta é validada com zod e cada
// célula é lida sem nunca transformar símbolo em zero.
import { z } from "zod";

import { buscarJson } from "../http.ts";
import { validarLote, type Fonte, type Indicador, type Lote, type Valor } from "../lote.ts";
import { lerCelula } from "./ibge-populacao.ts";

export const MUNICIPIO = "2203909";

export type Consulta = {
  tabela: number;
  variaveis: readonly number[];
  /** Classificação e categorias, ex.: "79[2670,2681]". */
  classificacao?: string;
};

export const urlSidra = ({ tabela, variaveis, classificacao }: Consulta) =>
  `https://servicodados.ibge.gov.br/api/v3/agregados/${tabela}/periodos/all/variaveis/` +
  `${variaveis.join("|")}?localidades=N6[${MUNICIPIO}]` +
  (classificacao ? `&classificacao=${classificacao}` : "");

export const esquemaSidra = z.array(
  z.object({
    id: z.string(),
    resultados: z.array(
      z.object({
        classificacoes: z.array(
          z.object({ id: z.string(), categoria: z.record(z.string(), z.string()) }),
        ),
        series: z.array(
          z.object({
            localidade: z.object({ id: z.string() }),
            serie: z.record(z.string().regex(/^\d{4}$/), z.string()),
          }),
        ),
      }),
    ),
  }),
);
export type RespostaSidra = z.infer<typeof esquemaSidra>;

export function extrairSidra(consulta: Consulta, fetchImpl: typeof fetch): Promise<unknown> {
  return buscarJson(urlSidra(consulta), { fetchImpl });
}

/**
 * Série anual de Floriano para uma variável (e, se houver, uma categoria da classificação).
 * Recusa resposta sem a variável, sem a categoria, com a categoria repetida ou de outro lugar.
 */
export function serieSidra(
  resposta: RespostaSidra,
  variavel: number,
  categoria?: number,
): Record<string, string> {
  const dados = resposta.find((v) => v.id === String(variavel));
  if (!dados) throw new Error(`a resposta do SIDRA não trouxe a variável ${variavel}`);
  const resultados = dados.resultados.filter(
    (r) =>
      categoria === undefined ||
      r.classificacoes.some((c) => Object.keys(c.categoria).includes(String(categoria))),
  );
  if (resultados.length !== 1) {
    throw new Error(
      `variável ${variavel}, categoria ${categoria ?? "-"}: esperava 1 resultado, veio ${resultados.length}`,
    );
  }
  const series = resultados[0]!.series;
  if (series.length !== 1 || series[0]!.localidade.id !== MUNICIPIO) {
    throw new Error(`variável ${variavel}: a resposta do SIDRA não é só de Floriano`);
  }
  return series[0]!.serie;
}

/**
 * Converte a série em valores do lote. "..." (não disponível) e ".." (não se aplica) não geram
 * linha: o IBGE não publicou o número. "X" vira "suprimido"; outros símbolos, "indisponível".
 * `fator` converte a unidade (ex.: 0,001 de mil reais para milhões), sem arredondar a fonte.
 */
export function valoresDaSerie(
  serie: Record<string, string>,
  indicador: string,
  opcoes: { desde?: number; fator?: number } = {},
): Valor[] {
  const { desde = 0, fator = 1 } = opcoes;
  return Object.entries(serie)
    .filter(([ano, texto]) => Number(ano) >= desde && !["...", ".."].includes(texto.trim()))
    .map(([ano, texto]) => {
      const celula = lerCelula(texto);
      const valor = celula.valor === null ? null : Number((celula.valor * fator).toPrecision(12));
      return {
        indicador_codigo: indicador,
        territorio_codigo: MUNICIPIO,
        periodo: `${ano}-01-01`,
        ...celula,
        valor,
      };
    });
}

export type IndicadorSidra = Omit<Indicador, "granularidade" | "nivel_territorial" | "eixo"> & {
  consulta: string;
  variavel: number;
  categoria?: number;
  /** Multiplica o valor publicado (ex.: 0,001 para passar de mil reais a milhões). */
  fator?: number;
  /** Primeiro ano usado (ex.: 2002, para evitar moedas anteriores ao real). */
  desde?: number;
};

/**
 * Monta extrair() e transformar() de uma fonte do SIDRA a partir das consultas e indicadores.
 * Indicadores de economia: eixo "economia", anuais, só de Floriano.
 */
export function fonteSidra<C extends string>(
  fonte: Fonte,
  consultas: Record<C, Consulta>,
  indicadores: readonly (IndicadorSidra & { consulta: C })[],
) {
  const nomes = Object.keys(consultas) as C[];
  const esquemaEntrada = z.object(
    Object.fromEntries(nomes.map((n) => [n, esquemaSidra])) as Record<C, typeof esquemaSidra>,
  );

  async function extrair(fetchImpl: typeof fetch = fetch): Promise<Record<C, unknown>> {
    const entrada = {} as Record<C, unknown>;
    for (const nome of nomes) entrada[nome] = await extrairSidra(consultas[nome], fetchImpl);
    return entrada;
  }

  function transformar(bruto: unknown): Lote {
    const entrada = esquemaEntrada.parse(bruto) as Record<C, RespostaSidra>;
    const valores: Valor[] = [];
    for (const i of indicadores) {
      const serie = serieSidra(entrada[i.consulta], i.variavel, i.categoria);
      const opcoes = {
        ...(i.fator ? { fator: i.fator } : {}),
        ...(i.desde ? { desde: i.desde } : {}),
      };
      const doIndicador = valoresDaSerie(serie, i.codigo, opcoes);
      if (!doIndicador.some((v) => v.situacao === "ok")) {
        throw new Error(`o SIDRA não trouxe nenhum valor para ${i.codigo}`);
      }
      valores.push(...doIndicador);
    }
    return validarLote({
      fonte,
      territorios: [],
      indicadores: indicadores.map(
        ({ consulta: _c, variavel: _v, categoria: _g, fator: _f, desde: _d, ...resto }) => ({
          ...resto,
          eixo: "economia",
          granularidade: "anual",
          nivel_territorial: "municipio",
        }),
      ),
      valores,
    });
  }

  return { extrair, transformar };
}
