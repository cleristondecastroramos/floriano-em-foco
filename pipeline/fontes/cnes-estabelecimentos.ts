// CNES — estabelecimentos de saúde ativos em Floriano.
// API de Dados Abertos do Ministério da Saúde (DEMAS), documentação Swagger em
// https://apidadosabertos.saude.gov.br/v1/ (versão 1.9.5, consultada em 16/12/2026):
//   GET /cnes/estabelecimentos?codigo_municipio=220390&status=1&limit=20&offset=N
//   - codigo_municipio: código de 6 dígitos (DATASUS); a resposta traz 220390
//   - status=1: somente estabelecimentos ativos (os inativos trazem motivo de desabilitação)
//   - limit: no máximo 20 por página; paginação por offset
//   GET /cnes/tipounidades: tabela oficial dos códigos de tipo de unidade.
// A API devolve a situação atual do cadastro, sem histórico. Por isso o valor é gravado no
// mês da coleta; o histórico se forma com as coletas mensais.
// A API traz nome, endereço, telefone e e-mail; aqui só contamos, nada disso é gravado.
import { z } from "zod";

import { buscarJson } from "../http.ts";
import { validarLote, type Indicador, type Lote, type Valor, type Fonte } from "../lote.ts";

export const CODIGO_FONTE = "ms_cnes_estabelecimentos";
const MUNICIPIO_DATASUS = 220390;
const TERRITORIO = "2203909";
const POR_PAGINA = 20;
const MAX_PAGINAS = 200;

export const URL_BASE =
  "https://apidadosabertos.saude.gov.br/cnes/estabelecimentos" +
  `?codigo_municipio=${MUNICIPIO_DATASUS}&status=1&limit=${POR_PAGINA}`;

const esquemaEstabelecimento = z.object({
  codigo_cnes: z.number().int(),
  codigo_tipo_unidade: z.number().int(),
  codigo_municipio: z.number().int(),
  estabelecimento_faz_atendimento_ambulatorial_sus: z.string().nullable(),
});
type Estabelecimento = z.infer<typeof esquemaEstabelecimento>;

const esquemaPagina = z.object({ estabelecimentos: z.array(z.unknown()) });

const esquemaBruto = z.object({
  coletado_em: z.iso.date(),
  estabelecimentos: z.array(esquemaEstabelecimento),
});
export type Bruto = z.infer<typeof esquemaBruto>;

type Regra = Omit<Indicador, "eixo" | "granularidade" | "nivel_territorial" | "casas_decimais"> & {
  conta: (e: Estabelecimento) => boolean;
};

const TIPOS = {
  postoDeSaude: 1,
  unidadeBasica: 2,
  hospitalGeral: 5,
  hospitalEspecializado: 7,
  caps: 70,
};
const LIMITACAO_BASE =
  "Mostra o cadastro no mês da coleta. Um estabelecimento cadastrado pode estar com " +
  "atendimento reduzido; o cadastro é atualizado pelos próprios gestores.";

const REGRAS: Regra[] = [
  {
    codigo: "cnes_estabelecimentos_ativos",
    nome: "Estabelecimentos de saúde",
    descricao: "Estabelecimentos de saúde ativos no CNES, públicos e privados.",
    unidade: "estabelecimentos",
    formula: "Contagem dos estabelecimentos com status ativo (status=1).",
    como_ler:
      "Inclui consultórios, clínicas, laboratórios, farmácias, hospitais e unidades básicas.",
    limitacoes: LIMITACAO_BASE,
    ordem: 10,
    conta: () => true,
  },
  {
    codigo: "cnes_estabelecimentos_sus_ambulatorial",
    nome: "Estabelecimentos com atendimento ambulatorial pelo SUS",
    descricao: "Estabelecimentos ativos que informam atendimento ambulatorial pelo SUS.",
    unidade: "estabelecimentos",
    formula: 'Ativos com estabelecimento_faz_atendimento_ambulatorial_sus = "SIM".',
    como_ler: "Mostra quantos lugares oferecem consultas e exames pelo SUS, sem internação.",
    limitacoes: `${LIMITACAO_BASE} Não inclui atendimento só de internação.`,
    ordem: 20,
    conta: (e) => e.estabelecimento_faz_atendimento_ambulatorial_sus === "SIM",
  },
  {
    codigo: "cnes_unidades_basicas",
    nome: "Unidades básicas de saúde",
    descricao: "Postos de saúde e centros de saúde/unidades básicas ativos.",
    unidade: "unidades",
    formula: "Ativos com tipo de unidade 1 (posto de saúde) ou 2 (centro de saúde/unidade básica).",
    como_ler: "São a porta de entrada do SUS: consultas, vacinas, pré-natal e acompanhamento.",
    limitacoes: LIMITACAO_BASE,
    ordem: 30,
    conta: (e) => [TIPOS.postoDeSaude, TIPOS.unidadeBasica].includes(e.codigo_tipo_unidade),
  },
  {
    codigo: "cnes_hospitais",
    nome: "Hospitais",
    descricao: "Hospitais gerais e especializados ativos, públicos e privados.",
    unidade: "hospitais",
    formula: "Ativos com tipo de unidade 5 (hospital geral) ou 7 (hospital especializado).",
    como_ler: "Conta hospitais públicos e privados; não mostra quantos leitos cada um tem.",
    limitacoes: `${LIMITACAO_BASE} Não conta unidades mistas nem hospitais-dia.`,
    ordem: 40,
    conta: (e) =>
      [TIPOS.hospitalGeral, TIPOS.hospitalEspecializado].includes(e.codigo_tipo_unidade),
  },
  {
    codigo: "cnes_caps",
    nome: "Centros de Atenção Psicossocial (CAPS)",
    descricao: "Centros de Atenção Psicossocial ativos.",
    unidade: "centros",
    formula: "Ativos com tipo de unidade 70 (centro de atenção psicossocial).",
    como_ler: "Atendem pessoas com sofrimento psíquico e uso de álcool e outras drogas.",
    limitacoes: LIMITACAO_BASE,
    ordem: 50,
    conta: (e) => e.codigo_tipo_unidade === TIPOS.caps,
  },
];

/** Data de hoje em Brasília, no formato AAAA-MM-DD. */
export function hojeEmBrasilia(agora = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
}

export const FONTE: Fonte = {
  codigo: CODIGO_FONTE,
  nome: "Cadastro Nacional de Estabelecimentos de Saúde (CNES)",
  orgao: "Ministério da Saúde",
  url: "https://apidadosabertos.saude.gov.br/v1/",
  licenca:
    "Dado aberto do Ministério da Saúde (API de Dados Abertos); a API não indica " +
    "licença específica para os dados. Cite a fonte.",
  periodicidade: "mensal (situação do cadastro no mês da coleta)",
  descricao: "Contagens de estabelecimentos de saúde ativos em Floriano, por tipo.",
};

export function transformar(entrada: unknown): Lote {
  const bruto = esquemaBruto.parse(entrada);
  const outros = bruto.estabelecimentos.filter((e) => e.codigo_municipio !== MUNICIPIO_DATASUS);
  if (outros.length > 0) throw new Error("a API devolveu estabelecimentos de outro município");
  if (bruto.estabelecimentos.length === 0) {
    throw new Error("a API não devolveu nenhum estabelecimento ativo para Floriano");
  }
  const periodo = `${bruto.coletado_em.slice(0, 7)}-01`;

  const indicadores: Indicador[] = REGRAS.map(({ conta: _conta, ...r }) => ({
    ...r,
    eixo: "saude",
    granularidade: "mensal",
    nivel_territorial: "municipio",
    casas_decimais: 0,
  }));
  const valores: Valor[] = REGRAS.map((r) => ({
    indicador_codigo: r.codigo,
    territorio_codigo: TERRITORIO,
    periodo,
    valor: bruto.estabelecimentos.filter(r.conta).length,
    situacao: "ok",
    observacao: `Situação do cadastro em ${bruto.coletado_em}.`,
  }));

  return validarLote({
    fonte: FONTE,
    territorios: [],
    indicadores,
    valores,
  });
}

export async function extrair(
  opcoes: { fetchImpl?: typeof fetch; agora?: Date; esperaBaseMs?: number } = {},
): Promise<Bruto> {
  const porCodigo = new Map<number, Estabelecimento>();
  for (let pagina = 0; pagina < MAX_PAGINAS; pagina++) {
    const url = `${URL_BASE}&offset=${pagina * POR_PAGINA}`;
    const resposta = esquemaPagina.parse(await buscarJson(url, opcoes));
    for (const item of resposta.estabelecimentos) {
      const e = esquemaEstabelecimento.parse(item);
      porCodigo.set(e.codigo_cnes, e);
    }
    if (resposta.estabelecimentos.length < POR_PAGINA) {
      return {
        coletado_em: hojeEmBrasilia(opcoes.agora),
        estabelecimentos: [...porCodigo.values()],
      };
    }
  }
  throw new Error(`a paginação do CNES passou de ${MAX_PAGINAS} páginas`);
}
