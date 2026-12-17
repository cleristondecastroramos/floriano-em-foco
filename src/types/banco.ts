import { z } from "zod";

// Tipos das views públicas do banco, mantidos à mão junto com supabase/migrations
// (não há acesso para gerá-los pela CLI do Supabase). As linhas lidas são validadas em
// tempo de execução com estes esquemas: se uma migração mudar a view, o erro aparece
// na leitura, não na tela.

export const eixosDoBanco = ["saude", "educacao", "assistencia_social", "contexto"] as const;
export const situacoesValor = ["ok", "suprimido", "indisponivel"] as const;
export const granularidades = ["anual", "mensal"] as const;
export const niveisTerritoriais = ["municipio", "regiao", "estado", "pais"] as const;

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
