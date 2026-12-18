import type { CSSProperties } from "react";
import {
  BookOpen,
  Briefcase,
  Droplets,
  HeartPulse,
  Leaf,
  MapPin,
  Users,
  Vote,
  Wifi,
  type LucideIcon,
} from "lucide-react";

import { formatarData, type Eixo, type IndicadorRecente } from "@/lib/indicadores";

/** Ícone de cada tema: a cor nunca aparece sozinha, sempre com o ícone e o nome. */
export const ICONES_DOS_EIXOS: Record<Eixo, LucideIcon> = {
  saude: HeartPulse,
  educacao: BookOpen,
  assistencia_social: Users,
  economia: Briefcase,
  saneamento: Droplets,
  meio_ambiente: Leaf,
  conectividade: Wifi,
  participacao: Vote,
  contexto: MapPin,
};

/** Variável CSS `--cor` com a cor do tema (valores em src/design/tokens.css). */
export function estiloDoEixo(eixo: Eixo): CSSProperties {
  return { "--cor": `var(--eixo-${eixo})` } as CSSProperties;
}

/** Endereço da página do tema: /temas/assistencia-social (hífen no lugar de "_"). */
export const slugDoEixo = (eixo: Eixo) => eixo.replaceAll("_", "-");

export function eixoDoSlug(slug: string): Eixo | undefined {
  const id = slug.replaceAll("-", "_");
  return id in ICONES_DOS_EIXOS ? (id as Eixo) : undefined;
}

/**
 * Resumo de cada tema em linguagem simples: o que os números cobrem e de onde vêm. Descreve,
 * sem tirar conclusões dos dados (texto editorial, revisado pelo mantenedor).
 */
export const RESUMOS_DOS_EIXOS: Record<Eixo, string> = {
  saude:
    "Quantos serviços de saúde existem em Floriano, como unidades básicas, hospitais e CAPS, e quanto a prefeitura gasta com saúde. Os serviços vêm do Cadastro Nacional de Estabelecimentos de Saúde (CNES); os gastos, das contas que a prefeitura entrega ao Tesouro Nacional.",
  educacao:
    "Escolas, matrículas, nota do Ideb e taxas de aprovação e abandono em Floriano, do Censo Escolar e do Ideb do INEP, além de quanto a prefeitura aplica em educação, declarado ao FNDE (SIOPE) e ao Tesouro Nacional.",
  assistencia_social:
    "Famílias no Cadastro Único e no Bolsa Família, unidades de assistência social (CRAS e CREAS) e quanto a prefeitura gasta na área. Os números vêm do Ministério do Desenvolvimento e Assistência Social e das contas da prefeitura.",
  economia:
    "Tamanho da economia de Floriano (PIB e o que cada setor produz), empresas e pessoas ocupadas, salário médio e produção agropecuária, todos do IBGE.",
  saneamento:
    "Quanto da população recebe água da rede, tem esgoto coletado e tratado e conta com coleta de lixo, segundo o Sistema Nacional de Informações em Saneamento Básico (SINISA), com dados informados pela prestadora e pela prefeitura.",
  meio_ambiente:
    "Focos de queimada vistos por satélite (INPE) e quanto do território é coberto por vegetação nativa, pasto, agricultura e cidade, ano a ano, além da perda de vegetação nativa (MapBiomas).",
  conectividade:
    "Acessos de internet fixa e linhas de celular em Floriano, informados pelas operadoras à Agência Nacional de Telecomunicações (Anatel).",
  participacao:
    "Eleitores aptos a votar em Floriano e a abstenção (quem não foi votar) em cada eleição, segundo o Tribunal Superior Eleitoral (TSE).",
  contexto:
    "Números gerais do município: população estimada pelo IBGE, dados do Censo 2022 sobre domicílios, moradores, idade e rendimento, e o gasto total da prefeitura.",
};

/**
 * Indicadores principais de cada tema, mostrados primeiro com a variação calculada. Escolha
 * editorial (revisada pelo mantenedor); só aparecem os que existem com valor publicado.
 */
export const PRINCIPAIS_DOS_EIXOS: Record<Eixo, readonly string[]> = {
  saude: [
    "cnes_unidades_basicas",
    "cnes_estabelecimentos_ativos",
    "tesouro_despesa_saude_participacao",
  ],
  educacao: ["inep_matriculas_educacao_basica", "inep_ideb_anos_iniciais", "siope_mde"],
  assistencia_social: ["mds_bolsa_familia_familias", "mds_cadunico_familias", "mds_cras"],
  economia: ["ibge_pib", "ibge_cempre_pessoal_ocupado", "ibge_cempre_salario_medio"],
  saneamento: [
    "sinisa_agua_populacao_atendida",
    "sinisa_esgoto_populacao_atendida",
    "sinisa_residuos_coleta_populacao",
  ],
  meio_ambiente: [
    "mapbiomas_vegetacao_nativa",
    "mapbiomas_perda_vegetacao_nativa",
    "inpe_focos_queimada",
  ],
  conectividade: ["anatel_banda_larga_acessos", "anatel_celular_linhas"],
  participacao: ["tse_eleitores_aptos", "tse_abstencao"],
  contexto: ["populacao_estimada", "censo_populacao", "censo_rendimento_medio_responsavel"],
};

/** Indicadores principais do tema que existem com valor publicado, na ordem da lista editorial. */
export function principaisDoTema(eixo: Eixo, doTema: IndicadorRecente[]): IndicadorRecente[] {
  return PRINCIPAIS_DOS_EIXOS[eixo].flatMap((codigo) => {
    const i = doTema.find((x) => x.indicador_codigo === codigo);
    return i && i.situacao === "ok" && !i.exemplo ? [i] : [];
  });
}

/** Resumo calculado do tema: quantos indicadores, de quantas fontes, e a carga mais recente. */
export function resumoCalculado(doTema: IndicadorRecente[]): string | null {
  if (doTema.length === 0) return null;
  const fontes = new Set(doTema.map((i) => i.fonte_codigo)).size;
  const ultima = doTema
    .map((i) => i.atualizado_em)
    .sort()
    .at(-1)!;
  const n = doTema.length;
  return `${n} ${n === 1 ? "indicador" : "indicadores"} de ${fontes} ${
    fontes === 1 ? "fonte" : "fontes"
  }; a atualização mais recente neste site foi em ${formatarData(ultima)}.`;
}
