import type { FontePublica } from "@/types/banco";

/**
 * Como cada fonte é atualizada neste site (ver docs/operacao.md) e o prazo, em dias, depois do
 * qual a atualização é considerada atrasada. O prazo dá folga para feriados e instabilidade.
 */
export const rotinas: Record<string, { como: string; prazoDias: number }> = {
  ibge_estimativas_populacao: { como: "automática, toda segunda-feira", prazoDias: 10 },
  ibge_censo_2022: {
    como: "manual, quando o IBGE revisa os arquivos do Censo 2022 (conferência uma vez por ano)",
    prazoDias: 400,
  },
  mds_misocial: { como: "automática, toda segunda-feira", prazoDias: 10 },
  ibge_pib_municipios: {
    como: "automática, toda segunda-feira (o IBGE publica um ano novo em dezembro)",
    prazoDias: 10,
  },
  ibge_cempre: {
    como: "automática, toda segunda-feira (o IBGE publica um ano novo no meio do ano)",
    prazoDias: 10,
  },
  ibge_pam: {
    como: "automática, toda segunda-feira (o IBGE publica um ano novo em setembro)",
    prazoDias: 10,
  },
  ibge_ppm: {
    como: "automática, toda segunda-feira (o IBGE publica um ano novo em setembro)",
    prazoDias: 10,
  },
  tesouro_siconfi: {
    como: "automática, toda segunda-feira (a prefeitura entrega as contas do ano até abril e o relatório do 6º bimestre até janeiro)",
    prazoDias: 10,
  },
  fnde_siope: {
    como: "automática, toda segunda-feira (o município declara ao FNDE; usamos o ano fechado)",
    prazoDias: 10,
  },
  tse_eleicoes: {
    como: "automática, toda segunda-feira (o TSE publica os números de cada eleição e as correções)",
    prazoDias: 10,
  },
  anatel_acessos: {
    como: "automática, toda segunda-feira (a Anatel publica os números de cada mês; usamos dezembro)",
    prazoDias: 10,
  },
  inpe_queimadas: {
    como: "automática, toda segunda-feira (o INPE publica o ano fechado no início do ano seguinte)",
    prazoDias: 10,
  },
  ms_cnes_estabelecimentos: { como: "manual, uma vez por mês", prazoDias: 40 },
  sinisa: {
    como: "manual, quando o Ministério das Cidades divulga um novo ano do SINISA (uma vez por ano)",
    prazoDias: 400,
  },
  inep_sinopse_educacao_basica: {
    como: "manual, quando o INEP publica uma nova Sinopse (uma vez por ano)",
    prazoDias: 400,
  },
  inep_taxas_rendimento: {
    como: "manual, quando o INEP publica as taxas do ano (uma vez por ano)",
    prazoDias: 400,
  },
  inep_ideb: {
    como: "manual, quando o INEP divulga um novo Ideb (a cada dois anos)",
    prazoDias: 800,
  },
  mapbiomas: {
    como: "manual, quando o MapBiomas publica uma nova coleção (uma vez por ano), com toda a série revista",
    prazoDias: 400,
  },
  ips_brasil: {
    como: "manual, quando o IPS Brasil publica uma nova edição (uma vez por ano), com nova leitura do farol",
    prazoDias: 400,
  },
};

export type Situacao = "em_dia" | "atrasada" | "falhou" | "nunca_carregada";

export const textoDaSituacao: Record<Situacao, string> = {
  em_dia: "Em dia",
  atrasada: "Atualização atrasada",
  falhou: "Última tentativa falhou",
  nunca_carregada: "Ainda não carregada",
};

const DIA = 24 * 60 * 60 * 1000;

/** Situação de uma fonte na data `agora`. Uma falha recente aparece mesmo com dados válidos. */
export function avaliarSituacao(
  fonte: Pick<FontePublica, "codigo" | "ultima_carga_em" | "ultima_tentativa">,
  agora: Date,
): Situacao {
  if (!fonte.ultima_carga_em) return "nunca_carregada";
  if (fonte.ultima_tentativa?.status === "falha") return "falhou";
  const prazo = rotinas[fonte.codigo]?.prazoDias ?? 40;
  const dias = (agora.getTime() - new Date(fonte.ultima_carga_em).getTime()) / DIA;
  return dias > prazo ? "atrasada" : "em_dia";
}
