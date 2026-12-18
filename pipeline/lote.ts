// Formato do lote aceito por public.ingestao_carregar (ver a migração
// supabase/migrations/20261217120100_funcoes_de_ingestao.sql). O esquema zod
// valida o lote antes do envio, para que erros de transformação apareçam aqui
// e não no banco.
import { z } from "zod";

export const situacoes = ["ok", "suprimido", "indisponivel"] as const;
export type Situacao = (typeof situacoes)[number];

const codigoSlug = z.string().regex(/^[a-z0-9_]+$/, "use letras minúsculas, números e _");

export const esquemaFonte = z.object({
  codigo: codigoSlug,
  nome: z.string().min(1),
  orgao: z.string().min(1),
  url: z.url({ protocol: /^https?$/ }),
  licenca: z.string().min(1),
  periodicidade: z.string().min(1),
  descricao: z.string(),
});

/** Código do território: o do IBGE ou, para a situação do domicílio, 2203909_urbana/_rural. */
const codigoTerritorio = z
  .string()
  .regex(/^\d+(_(urbana|rural))?$/, "código do IBGE, com _urbana ou _rural para a situação");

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

export const esquemaTerritorio = z.object({
  codigo: codigoTerritorio,
  nome: z.string().min(1),
  nivel: z.enum(niveisTerritoriais),
  uf: z.string().length(2).nullable(),
  pai_codigo: codigoTerritorio.nullable().optional(),
  ano_malha: z.int().min(1990).max(2100).nullable().optional(),
});

export const esquemaIndicador = z.object({
  codigo: codigoSlug,
  eixo: z.enum([
    "saude",
    "educacao",
    "assistencia_social",
    "economia",
    "saneamento",
    "meio_ambiente",
    "conectividade",
    "participacao",
    "contexto",
  ]),
  nome: z.string().min(1),
  descricao: z.string().min(1),
  unidade: z.string().min(1),
  granularidade: z.enum(["anual", "bienal", "mensal"]),
  nivel_territorial: z.enum(niveisTerritoriais),
  pai_codigo: codigoSlug.nullable().optional(),
  formula: z.string(),
  como_ler: z.string(),
  limitacoes: z.string(),
  casas_decimais: z.int().min(0).max(4),
  ordem: z.int().min(0),
});

export const esquemaValor = z
  .object({
    indicador_codigo: codigoSlug,
    territorio_codigo: codigoTerritorio,
    periodo: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])-01$/, "período no formato AAAA-MM-01"),
    valor: z.number().finite().nullable(),
    situacao: z.enum(situacoes),
    observacao: z.string().nullable(),
    /** Farol de desempenho do IPS Brasil; só as fontes que o publicam preenchem. */
    farol: z.enum(["forte", "neutro", "fraco", "sem_informacao"]).optional(),
  })
  // Mesma regra do banco: só valores "ok" têm número; suprimido nunca vira zero.
  .refine((v) => (v.situacao === "ok") === (v.valor !== null), {
    message: "valor numérico só quando a situação é ok",
  });

export const LIMITE_VALORES_POR_LOTE = 50_000;

export const esquemaLote = z
  .object({
    fonte: esquemaFonte,
    territorios: z.array(esquemaTerritorio),
    indicadores: z.array(esquemaIndicador).min(1),
    valores: z.array(esquemaValor).max(LIMITE_VALORES_POR_LOTE),
  })
  .superRefine((lote, ctx) => {
    const indicadores = new Set(lote.indicadores.map((i) => i.codigo));
    const chaves = new Set<string>();
    lote.valores.forEach((v, i) => {
      if (!indicadores.has(v.indicador_codigo)) {
        ctx.addIssue({
          code: "custom",
          path: ["valores", i, "indicador_codigo"],
          message: `indicador ${v.indicador_codigo} não está no lote`,
        });
      }
      const chave = `${v.indicador_codigo}|${v.territorio_codigo}|${v.periodo}`;
      if (chaves.has(chave)) {
        ctx.addIssue({ code: "custom", path: ["valores", i], message: `valor repetido: ${chave}` });
      }
      chaves.add(chave);
    });
  });

export type Fonte = z.infer<typeof esquemaFonte>;
export type Territorio = z.infer<typeof esquemaTerritorio>;
export type Indicador = z.infer<typeof esquemaIndicador>;
export type Valor = z.infer<typeof esquemaValor>;
export type Lote = z.infer<typeof esquemaLote>;

/** Valida o lote e devolve uma mensagem legível em caso de erro. */
export function validarLote(lote: unknown): Lote {
  const resultado = esquemaLote.safeParse(lote);
  if (!resultado.success) {
    throw new Error(`lote inválido:\n${z.prettifyError(resultado.error)}`);
  }
  return resultado.data;
}

/** Primeiro dia do ano, formato usado pelo banco para séries anuais. */
export const periodoAnual = (ano: number | string) => `${ano}-01-01`;
