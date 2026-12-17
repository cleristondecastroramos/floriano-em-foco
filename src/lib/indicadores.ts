import { queryOptions } from "@tanstack/react-query";

import type { EixoDoBanco, Granularidade, IndicadorRecente, ValorSerie } from "@/types/banco";
import { listarFontes, listarIndicadores, obterIndicador } from "./indicadores.functions";
import { CODIGO_IBGE_FLORIANO } from "./territorios";

export type { IndicadorRecente, ValorSerie };
export { CODIGO_IBGE_FLORIANO };

export const eixos = [
  { id: "saude", nome: "Saúde" },
  { id: "educacao", nome: "Educação" },
  { id: "assistencia_social", nome: "Assistência Social" },
] as const;

export type Eixo = (typeof eixos)[number]["id"];

const nomesDosEixos: Record<EixoDoBanco, string> = {
  saude: "Saúde",
  educacao: "Educação",
  assistencia_social: "Assistência Social",
  contexto: "Contexto do município",
};

export function nomeDoEixo(eixo: EixoDoBanco) {
  return nomesDosEixos[eixo];
}

export function normalizarEixo(eixo?: string): Eixo {
  return eixos.find((item) => item.id === eixo)?.id ?? "saude";
}

export function filtrarIndicadores(indicadores: IndicadorRecente[], eixo: Eixo) {
  return indicadores
    .filter((indicador) => indicador.eixo === eixo)
    .sort((a, b) => a.ordem - b.ordem || a.indicador_nome.localeCompare(b.indicador_nome, "pt-BR"));
}

export function temDadosDeExemplo(indicadores: IndicadorRecente[]) {
  return indicadores.some((indicador) => indicador.exemplo);
}

/** Texto do valor; valores suprimidos ou indisponíveis nunca aparecem como zero. */
export function formatarValor(
  indicador: Pick<IndicadorRecente, "valor" | "situacao" | "casas_decimais">,
) {
  if (indicador.situacao === "suprimido") return "Suprimido";
  if (indicador.situacao === "indisponivel" || indicador.valor === null) return "Indisponível";
  return indicador.valor.toLocaleString("pt-BR", {
    minimumFractionDigits: indicador.casas_decimais,
    maximumFractionDigits: indicador.casas_decimais,
  });
}

/** O símbolo de porcentagem vai junto do número, sem espaço ("97,9%"); as outras unidades, separadas. */
export const unidadeColada = (unidade: string) => unidade === "%";

/** Número já formatado com a sua unidade: "97,9%" ou "6,1 pontos (0 a 10)". */
export const comUnidade = (numero: string, unidade: string) =>
  unidadeColada(unidade) ? `${numero}${unidade}` : `${numero} ${unidade}`;

const meses = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** Período de referência: "2025" (anual ou bienal) ou "mar/2025" (mensal). */
export function formatarPeriodo(periodo: string, granularidade: Granularidade) {
  const [ano, mes] = periodo.split("-");
  if (granularidade === "mensal" && mes) return `${meses[Number(mes) - 1] ?? mes}/${ano}`;
  return ano ?? periodo;
}

/** Data de atualização no fuso de Brasília, ex.: "16/12/2026". */
export function formatarData(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

export const indicadoresQueryOptions = () =>
  queryOptions({
    queryKey: ["indicadores", CODIGO_IBGE_FLORIANO],
    queryFn: () => listarIndicadores(),
  });

export const indicadorQueryOptions = (codigo: string) =>
  queryOptions({
    queryKey: ["indicador", CODIGO_IBGE_FLORIANO, codigo],
    queryFn: () => obterIndicador({ data: { codigo } }),
  });

export const fontesQueryOptions = () =>
  queryOptions({
    queryKey: ["fontes"],
    queryFn: () => listarFontes(),
  });
