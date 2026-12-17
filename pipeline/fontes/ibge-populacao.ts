// IBGE — estimativas de população residente (tabela SIDRA 6579, variável 9324).
// API de agregados v3: https://servicodados.ibge.gov.br/api/docs/agregados?versao=3
// Confirmado em 16/12/2026: metadados da tabela 6579 (periodicidade anual, 2001–2026,
// níveis N1, N2, N3 e N6) e série de Floriano (2203909). Os anos de censo ou contagem
// (2007, 2010, 2022 e 2023) não têm estimativa nesta tabela e simplesmente não vêm.
import { z } from "zod";

import { periodoAnual, validarLote, type Lote, type Situacao, type Valor } from "../lote.ts";

export const CODIGO_FONTE = "ibge_estimativas_populacao";
export const CODIGO_INDICADOR = "populacao_estimada";

const TERRITORIOS = [
  { codigo: "2203909", nome: "Floriano", nivel: "municipio", uf: "PI", localidade: "N6[2203909]" },
  { codigo: "22", nome: "Piauí", nivel: "estado", uf: "PI", localidade: "N3[22]" },
  { codigo: "1", nome: "Brasil", nivel: "pais", uf: null, localidade: "N1[all]" },
] as const;

export const URL_API =
  "https://servicodados.ibge.gov.br/api/v3/agregados/6579/periodos/all/variaveis/9324" +
  `?localidades=${TERRITORIOS.map((t) => t.localidade).join("|")}`;

const esquemaResposta = z
  .array(
    z.object({
      id: z.literal("9324"),
      resultados: z
        .array(
          z.object({
            series: z.array(
              z.object({
                localidade: z.object({ id: z.string() }),
                serie: z.record(z.string().regex(/^\d{4}$/), z.string()),
              }),
            ),
          }),
        )
        .length(1),
    }),
  )
  .length(1);

/** Converte uma célula do SIDRA. Símbolos não numéricos nunca viram zero. */
export function lerCelula(texto: string): Pick<Valor, "valor" | "situacao" | "observacao"> {
  const limpo = texto.trim();
  if (/^-?\d+(\.\d+)?$/.test(limpo))
    return { valor: Number(limpo), situacao: "ok", observacao: null };
  // "X" é o símbolo do IBGE para valor inibido para não identificar o informante.
  const situacao: Situacao = limpo === "X" ? "suprimido" : "indisponivel";
  return { valor: null, situacao, observacao: `símbolo do IBGE: "${limpo}"` };
}

/** Transforma a resposta da API em lote. Função pura, testada com resposta real gravada. */
export function transformar(resposta: unknown): Lote {
  const [variavel] = esquemaResposta.parse(resposta);
  const codigos = new Set<string>(TERRITORIOS.map((t) => t.codigo));
  const valores: Valor[] = [];
  for (const serie of variavel!.resultados[0]!.series) {
    const territorio = serie.localidade.id;
    if (!codigos.has(territorio))
      throw new Error(`localidade inesperada na resposta: ${territorio}`);
    for (const [ano, celula] of Object.entries(serie.serie)) {
      valores.push({
        indicador_codigo: CODIGO_INDICADOR,
        territorio_codigo: territorio,
        periodo: periodoAnual(ano),
        ...lerCelula(celula),
      });
    }
  }
  if (!valores.some((v) => v.territorio_codigo === "2203909")) {
    throw new Error("a resposta do IBGE não trouxe Floriano");
  }

  return validarLote({
    fonte: {
      codigo: CODIGO_FONTE,
      nome: "Estimativas da população residente",
      orgao: "IBGE",
      url: "https://sidra.ibge.gov.br/tabela/6579",
      licenca: "Dado público do IBGE; a tabela não indica licença específica. Cite a fonte.",
      periodicidade: "anual",
      descricao:
        "Estimativas anuais da população residente nos municípios, estados e no Brasil " +
        "(SIDRA, tabela 6579).",
    },
    territorios: TERRITORIOS.map(({ codigo, nome, nivel, uf }) => ({ codigo, nome, nivel, uf })),
    indicadores: [
      {
        codigo: CODIGO_INDICADOR,
        eixo: "contexto",
        nome: "População estimada",
        descricao: "Número estimado de pessoas que moram no município.",
        unidade: "pessoas",
        granularidade: "anual",
        nivel_territorial: "municipio",
        formula: "Valor publicado pelo IBGE (tabela 6579, variável 9324), sem transformação.",
        como_ler:
          "Ajuda a dar escala aos outros números: por exemplo, quantos atendimentos " +
          "existem para o tamanho da população.",
        limitacoes:
          "É uma estimativa, não uma contagem. Anos de censo ou contagem (2007, 2010, 2022 " +
          "e 2023) não têm estimativa nesta tabela.",
        casas_decimais: 0,
        ordem: 10,
      },
    ],
    valores,
  });
}

export async function extrair(fetchImpl: typeof fetch = fetch): Promise<unknown> {
  const resposta = await fetchImpl(URL_API, { signal: AbortSignal.timeout(60_000) });
  if (!resposta.ok) throw new Error(`API do IBGE respondeu ${resposta.status}`);
  return resposta.json();
}
