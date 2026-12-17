// MDS — MI Social (SAGICAD): séries mensais do Cadastro Único, Bolsa Família e CadSUAS.
// Serviço público do MDS, sem documentação oficial dos campos (uso aprovado pelo mantenedor
// em 16/12/2026). Por isso usamos só campos de nome inequívoco e conferimos o formato:
//   GET https://aplicacoes.mds.gov.br/sagi/servicos/misocial?q=*:*&fq=codigo_ibge:220390
//       &fl=<campos>&sort=anomes_s asc&rows=1000&wt=json
//   - codigo_ibge com 6 dígitos; anomes_s no formato AAAAMM
//   - quando o mês não tem o dado, o campo não vem (não vem zero)
// Campos conhecidos com defeito, NÃO usados: pbf_vlr_repassado_d (repete o código do mês).
import { z } from "zod";

import { buscarJson } from "../http.ts";
import { validarLote, type Indicador, type Lote, type Valor, type Fonte } from "../lote.ts";

export const CODIGO_FONTE = "mds_misocial";
const MUNICIPIO_6 = "220390";
const TERRITORIO = "2203909";

const LIMITACAO_SERVICO =
  "Fonte: serviço MI Social do MDS, que não publica documentação dos campos. Meses sem " +
  "dado no serviço ficam em branco.";

const INDICADORES: (Omit<
  Indicador,
  "eixo" | "granularidade" | "nivel_territorial" | "casas_decimais"
> & { campo: string })[] = [
  {
    codigo: "mds_cadunico_familias",
    campo: "cadun_qtd_familias_cadastradas_i",
    nome: "Famílias no Cadastro Único",
    descricao: "Famílias inscritas no Cadastro Único para Programas Sociais.",
    unidade: "famílias",
    formula: "Campo cadun_qtd_familias_cadastradas_i do MI Social, sem transformação.",
    como_ler:
      "O Cadastro Único é a porta de entrada para o Bolsa Família e outros programas sociais.",
    limitacoes: `Estar no cadastro não significa receber benefício. ${LIMITACAO_SERVICO}`,
    ordem: 10,
  },
  {
    codigo: "mds_cadunico_pessoas",
    campo: "cadun_qtd_pessoas_cadastradas_i",
    nome: "Pessoas no Cadastro Único",
    descricao: "Pessoas que fazem parte de famílias inscritas no Cadastro Único.",
    unidade: "pessoas",
    formula: "Campo cadun_qtd_pessoas_cadastradas_i do MI Social, sem transformação.",
    como_ler: "Compare com a população do município para ver o alcance do cadastro.",
    limitacoes: LIMITACAO_SERVICO,
    ordem: 20,
  },
  {
    codigo: "mds_bolsa_familia_familias",
    campo: "qtd_familias_beneficiarias_bolsa_familia_i",
    nome: "Famílias no Bolsa Família",
    descricao: "Famílias que receberam o Bolsa Família no mês.",
    unidade: "famílias",
    formula: "Campo qtd_familias_beneficiarias_bolsa_familia_i do MI Social, sem transformação.",
    como_ler: "Mostra quantas famílias de Floriano recebem a transferência de renda do programa.",
    limitacoes:
      "As regras do programa mudaram ao longo do tempo; o atual Bolsa Família começou em março " +
      "de 2023. Há meses sem dado, como entre novembro de 2021 e o início de 2023. " +
      LIMITACAO_SERVICO,
    ordem: 30,
  },
  {
    codigo: "mds_cras",
    campo: "cadsuas_qtd_cras_i",
    nome: "Centros de Referência de Assistência Social (CRAS)",
    descricao: "CRAS do município registrados no CadSUAS.",
    unidade: "centros",
    formula: "Campo cadsuas_qtd_cras_i do MI Social, sem transformação.",
    como_ler: "O CRAS atende famílias; na maioria dos municípios, é onde se faz o Cadastro Único.",
    limitacoes: `Disponível a partir de 2023. ${LIMITACAO_SERVICO}`,
    ordem: 40,
  },
  {
    codigo: "mds_creas",
    campo: "cadsuas_qtd_creas_i",
    nome: "Centros de Referência Especializados de Assistência Social (CREAS)",
    descricao: "CREAS do município registrados no CadSUAS.",
    unidade: "centros",
    formula: "Campo cadsuas_qtd_creas_i do MI Social, sem transformação.",
    como_ler: "O CREAS atende pessoas e famílias em situação de violação de direitos.",
    limitacoes: `Disponível a partir de 2023. ${LIMITACAO_SERVICO}`,
    ordem: 50,
  },
];

export const URL_API =
  "https://aplicacoes.mds.gov.br/sagi/servicos/misocial?q=*:*" +
  `&fq=codigo_ibge:${MUNICIPIO_6}` +
  `&fl=codigo_ibge,anomes_s,${INDICADORES.map((i) => i.campo).join(",")}` +
  "&sort=anomes_s%20asc&rows=1000&wt=json";

const esquemaResposta = z.object({
  response: z.object({
    numFound: z.number().int(),
    docs: z.array(
      z
        .object({
          codigo_ibge: z.string(),
          anomes_s: z.string().regex(/^\d{4}(0[1-9]|1[0-2])$/, "anomes_s fora do formato AAAAMM"),
        })
        .catchall(z.unknown()),
    ),
  }),
});

export const FONTE: Fonte = {
  codigo: CODIGO_FONTE,
  nome: "MI Social (Cadastro Único, Bolsa Família e CadSUAS)",
  orgao: "Ministério do Desenvolvimento e Assistência Social (MDS)",
  url: "https://aplicacoes.mds.gov.br/sagi/servicos/misocial",
  licenca:
    "Conteúdo do portal do MDS sob Creative Commons Atribuição-SemDerivações 3.0; " +
    "os números são reproduzidos sem alteração, com citação da fonte.",
  periodicidade: "mensal",
  descricao:
    "Séries mensais do MDS para Floriano. O serviço não publica documentação dos campos; " +
    "só são usados campos de nome inequívoco.",
};

export function transformar(entrada: unknown): Lote {
  const { response } = esquemaResposta.parse(entrada);
  if (response.docs.length === 0) throw new Error("o MI Social não devolveu meses para Floriano");
  if (response.docs.length < response.numFound) {
    throw new Error(`o MI Social devolveu ${response.docs.length} de ${response.numFound} meses`);
  }
  const meses = new Set<string>();
  const valores: Valor[] = [];
  for (const doc of response.docs) {
    if (doc.codigo_ibge !== MUNICIPIO_6) {
      throw new Error(`o MI Social devolveu outro município: ${doc.codigo_ibge}`);
    }
    if (meses.has(doc.anomes_s)) throw new Error(`mês repetido no MI Social: ${doc.anomes_s}`);
    meses.add(doc.anomes_s);
    const periodo = `${doc.anomes_s.slice(0, 4)}-${doc.anomes_s.slice(4)}-01`;
    for (const ind of INDICADORES) {
      const bruto = doc[ind.campo];
      if (bruto === undefined || bruto === null) continue; // mês sem o dado: não é criado
      if (typeof bruto !== "number" || !Number.isInteger(bruto) || bruto < 0) {
        throw new Error(`valor inesperado em ${ind.campo} (${doc.anomes_s}): ${String(bruto)}`);
      }
      valores.push({
        indicador_codigo: ind.codigo,
        territorio_codigo: TERRITORIO,
        periodo,
        // O serviço omite o campo quando não há dado; um zero explícito é tratado como não
        // informado, porque essas contagens nunca são zero em Floriano.
        ...(bruto === 0
          ? { valor: null, situacao: "indisponivel" as const, observacao: "o MI Social informou 0" }
          : { valor: bruto, situacao: "ok" as const, observacao: null }),
      });
    }
  }
  if (valores.length === 0)
    throw new Error("o MI Social não trouxe nenhum valor dos campos usados");

  return validarLote({
    fonte: FONTE,
    territorios: [],
    indicadores: INDICADORES.map(({ campo: _c, ...r }) => ({
      ...r,
      eixo: "assistencia_social",
      granularidade: "mensal",
      nivel_territorial: "municipio",
      casas_decimais: 0,
    })),
    valores,
  });
}

export function extrair(fetchImpl: typeof fetch = fetch): Promise<unknown> {
  return buscarJson(URL_API, { fetchImpl, timeoutMs: 120_000 });
}
