import { queryOptions } from "@tanstack/react-query";

import type { EixoDoBanco, Granularidade, IndicadorRecente, ValorSerie } from "@/types/banco";
import {
  listarFontes,
  listarIndicadores,
  listarValoresNoMunicipio,
  obterIndicador,
  obterIps,
} from "./indicadores.functions";
import { CODIGO_IBGE_FLORIANO } from "./territorios";

export type { IndicadorRecente, ValorSerie };
export { CODIGO_IBGE_FLORIANO };

export const eixos = [
  { id: "saude", nome: "Saúde" },
  { id: "educacao", nome: "Educação" },
  { id: "assistencia_social", nome: "Assistência Social" },
  { id: "economia", nome: "Economia e trabalho" },
  { id: "saneamento", nome: "Saneamento" },
  { id: "meio_ambiente", nome: "Meio ambiente" },
  { id: "conectividade", nome: "Conectividade" },
  { id: "participacao", nome: "Participação" },
  { id: "contexto", nome: "Contexto" },
] as const;

export type Eixo = (typeof eixos)[number]["id"];

const nomesDosEixos: Record<EixoDoBanco, string> = {
  saude: "Saúde",
  educacao: "Educação",
  assistencia_social: "Assistência Social",
  economia: "Economia e trabalho",
  saneamento: "Saneamento",
  meio_ambiente: "Meio ambiente",
  conectividade: "Conectividade",
  participacao: "Participação",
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

/**
 * Unidades escritas junto do número, num texto só: "97,9%" e "R$ 2.108,95". As outras ficam
 * separadas, depois do número ("6,1 pontos (0 a 10)").
 */
export const unidadeColada = (unidade: string) => unidade === "%" || unidade === "R$";

/** Número já formatado com a sua unidade: "97,9%", "R$ 2.108,95" ou "6,1 pontos (0 a 10)". */
export function comUnidade(numero: string, unidade: string) {
  if (unidade === "%") return `${numero}%`;
  // Espaço que não quebra a linha entre o símbolo e o número.
  if (unidade === "R$") return `R$\u00a0${numero}`;
  return `${numero} ${unidade}`;
}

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

/** Valores mais recentes dos territórios dentro de Floriano (bairros e áreas urbana e rural). */
export const valoresNoMunicipioQueryOptions = () =>
  queryOptions({
    queryKey: ["valores-no-municipio", CODIGO_IBGE_FLORIANO],
    queryFn: () => listarValoresNoMunicipio(),
  });

/** IPS Brasil (hierarquia e valores com farol); null enquanto não for publicado. */
export const ipsQueryOptions = () =>
  queryOptions({
    queryKey: ["ips", CODIGO_IBGE_FLORIANO],
    queryFn: () => obterIps(),
  });

export const fontesQueryOptions = () =>
  queryOptions({
    queryKey: ["fontes"],
    queryFn: () => listarFontes(),
  });
