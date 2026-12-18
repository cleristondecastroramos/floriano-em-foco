import { z } from "zod";

// Tipos das views públicas do banco, mantidos à mão junto com supabase/migrations
// (não há acesso para gerá-los pela CLI do Supabase). As linhas lidas são validadas em
// tempo de execução com estes esquemas: se uma migração mudar a view, o erro aparece
// na leitura, não na tela.

export const eixosDoBanco = [
  "saude",
  "educacao",
  "assistencia_social",
  "economia",
  "saneamento",
  "meio_ambiente",
  "conectividade",
  "participacao",
  "contexto",
] as const;
export const situacoesValor = ["ok", "suprimido", "indisponivel"] as const;
export const granularidades = ["anual", "bienal", "mensal"] as const;
export const niveisTerritoriais = [
  "municipio",
  "regiao",
  "estado",
  "pais",
  "distrito",
  "bairro",
  "setor_censitario",
  "situacao",
] as const;

export type EixoDoBanco = (typeof eixosDoBanco)[number];
export type SituacaoValor = (typeof situacoesValor)[number];
export type Granularidade = (typeof granularidades)[number];

/** Linha de public.v_indicadores_recentes (20261217120000_modelo_de_dados). */
export const esquemaIndicadorRecente = z.object({
  indicador_codigo: z.string(),
  eixo: z.enum(eixosDoBanco),
  indicador_nome: z.string(),
  descricao: z.string(),
  unidade: z.string(),
  casas_decimais: z.number().int(),
  granularidade: z.enum(granularidades),
  nivel_territorial: z.enum(niveisTerritoriais),
  como_ler: z.string(),
  limitacoes: z.string(),
  ordem: z.number().int(),
  territorio_codigo: z.string(),
  territorio_nome: z.string(),
  territorio_nivel: z.enum(niveisTerritoriais),
  periodo: z.iso.date(),
  valor: z.number().nullable(),
  situacao: z.enum(situacoesValor),
  atualizado_em: z.string(),
  fonte_codigo: z.string(),
  fonte_nome: z.string(),
  fonte_orgao: z.string(),
  fonte_url: z.string(),
  exemplo: z.boolean(),
});

export type IndicadorRecente = z.infer<typeof esquemaIndicadorRecente>;

/** Colunas de v_indicadores_recentes, na ordem do esquema acima. */
export const colunasIndicadorRecente = Object.keys(esquemaIndicadorRecente.shape).join(", ");

/** Valor mais recente num território dentro de Floriano (bairro ou área urbana/rural). */
export const esquemaValorNoMunicipio = esquemaIndicadorRecente.pick({
  indicador_codigo: true,
  indicador_nome: true,
  eixo: true,
  unidade: true,
  casas_decimais: true,
  granularidade: true,
  ordem: true,
  territorio_codigo: true,
  territorio_nome: true,
  territorio_nivel: true,
  periodo: true,
  valor: true,
  situacao: true,
  atualizado_em: true,
  fonte_nome: true,
  exemplo: true,
});

export type ValorNoMunicipio = z.infer<typeof esquemaValorNoMunicipio>;

export const colunasValorNoMunicipio = Object.keys(esquemaValorNoMunicipio.shape).join(", ");

/** Linha de public.v_valores usada nas séries históricas (só as colunas necessárias). */
export const esquemaValorSerie = z.object({
  periodo: z.iso.date(),
  valor: z.number().nullable(),
  situacao: z.enum(situacoesValor),
  observacao: z.string().nullable(),
  atualizado_em: z.string(),
});

export type ValorSerie = z.infer<typeof esquemaValorSerie>;

export const colunasValorSerie = Object.keys(esquemaValorSerie.shape).join(", ");

/**
 * IPS Brasil: valores de Floriano com o farol (v_valores, coluna criada em
 * 20261227120000_farol_de_desempenho). Só é lido quando IPS_PUBLICADO é true, porque a coluna
 * não existe no banco antes dessa migração.
 */
export const esquemaValorIps = z.object({
  indicador_codigo: z.string(),
  periodo: z.iso.date(),
  valor: z.number().nullable(),
  situacao: z.enum(situacoesValor),
  observacao: z.string().nullable(),
  atualizado_em: z.string(),
  farol: z.enum(["forte", "neutro", "fraco", "sem_informacao"]).nullable(),
});

export const colunasValorIps = Object.keys(esquemaValorIps.shape).join(", ");

/** Item da hierarquia do IPS (public.indicadores com pai_codigo). */
export const esquemaItemIps = z.object({
  codigo: z.string(),
  nome: z.string(),
  pai_codigo: z.string().nullable(),
  unidade: z.string(),
  casas_decimais: z.number().int(),
  ordem: z.number().int(),
});

export const colunasItemIps = Object.keys(esquemaItemIps.shape).join(", ");

/**
 * Ficha do indicador: fórmula (public.indicadores) e periodicidade e licença da fonte
 * (public.fontes). Lida pela página do indicador.
 */
export const esquemaFicha = z.object({
  formula: z.string(),
  periodicidade: z.string(),
  licenca: z.string(),
});

export type FichaDoIndicador = z.infer<typeof esquemaFicha>;

/** Linha de public.fontes (dados descritivos e licença), lida pela página "Sobre os dados". */
export const esquemaFonte = z.object({
  codigo: z.string(),
  nome: z.string(),
  orgao: z.string(),
  url: z.string(),
  licenca: z.string(),
  periodicidade: z.string(),
  descricao: z.string(),
  exemplo: z.boolean(),
});

export const colunasFonte = Object.keys(esquemaFonte.shape).join(", ");

/** Colunas usadas de public.v_status_fontes. */
export const esquemaStatusFonte = z.object({
  codigo: z.string(),
  ultima_carga_em: z.string().nullable(),
});

/** Colunas públicas de public.cargas (as mensagens de erro não são públicas). */
export const esquemaCarga = z.object({
  fonte_codigo: z.string(),
  inicio: z.string(),
  status: z.enum(["em_andamento", "sucesso", "falha"]),
});

export type FontePublica = z.infer<typeof esquemaFonte> & {
  ultima_carga_em: string | null;
  /** Última tentativa de carga, bem-sucedida ou não. */
  ultima_tentativa: { em: string; status: "em_andamento" | "sucesso" | "falha" } | null;
};
