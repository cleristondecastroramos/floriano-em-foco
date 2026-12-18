// IBGE — Pesquisa da Pecuária Municipal (PPM), SIDRA tabelas 74 (produção de origem animal) e
// 3939 (efetivo dos rebanhos). Confirmado em 17/12/2026 nos metadados: anual, 1974–2025, nível
// N6. Usamos de 2002 em diante, como o PIB dos municípios.
import type { Fonte } from "../lote.ts";
import { fonteSidra, type IndicadorSidra } from "./sidra.ts";

export const CODIGO_FONTE = "ibge_ppm";

export const FONTE: Fonte = {
  codigo: CODIGO_FONTE,
  nome: "Pesquisa da Pecuária Municipal (PPM)",
  orgao: "IBGE",
  url: "https://sidra.ibge.gov.br/pesquisa/ppm/tabelas",
  licenca: "Dado público do IBGE; as tabelas não indicam licença específica. Cite a fonte.",
  periodicidade: "anual",
  descricao:
    "Valor da produção de origem animal (leite, ovos, mel) e tamanho dos rebanhos do município " +
    "(SIDRA, tabelas 74 e 3939).",
};

export const CONSULTAS = {
  producao: { tabela: 74, variaveis: [215], classificacao: "80[0]" },
  rebanhos: { tabela: 3939, variaveis: [105], classificacao: "79[2670,2681,2677,32794,32796]" },
} as const;

const LIMITE_REBANHO =
  "Estimativa feita por informantes do IBGE no município, com referência em 31 de dezembro; não é contagem animal por animal.";

const rebanho = (
  categoria: number,
  codigo: string,
  nome: string,
  ordem: number,
): IndicadorSidra & { consulta: "rebanhos" } => ({
  consulta: "rebanhos",
  variavel: 105,
  categoria,
  desde: 2002,
  codigo,
  nome,
  descricao: `Número de cabeças do rebanho no município em 31 de dezembro.`,
  unidade: "cabeças",
  formula: `Efetivo dos rebanhos, categoria ${categoria} (tabela 3939, variável 105), sem transformação.`,
  como_ler: "Mostra a importância de cada criação no campo do município.",
  limitacoes: LIMITE_REBANHO,
  casas_decimais: 0,
  ordem,
});

export const INDICADORES = [
  {
    consulta: "producao",
    variavel: 215,
    categoria: 0,
    fator: 0.001,
    desde: 2002,
    codigo: "ibge_ppm_valor_producao_animal",
    nome: "Valor da produção de origem animal",
    descricao:
      "Valor do leite, dos ovos, do mel e de outros produtos de origem animal produzidos no município, em milhões de reais.",
    unidade: "milhões de reais",
    formula: "Valor da produção, total (tabela 74, variável 215) ÷ 1.000.",
    como_ler: "Não inclui a venda de animais para abate.",
    limitacoes:
      "Estimativa feita por informantes do IBGE no município. Valores em reais correntes, sem correção pela inflação.",
    casas_decimais: 1,
    ordem: 210,
  },
  rebanho(2670, "ibge_ppm_bovinos", "Rebanho de bovinos", 220),
  rebanho(2681, "ibge_ppm_caprinos", "Rebanho de caprinos", 230),
  rebanho(2677, "ibge_ppm_ovinos", "Rebanho de ovinos", 240),
  rebanho(32794, "ibge_ppm_suinos", "Rebanho de suínos", 250),
  rebanho(32796, "ibge_ppm_galinaceos", "Galos, frangos e galinhas", 260),
] as const satisfies readonly (IndicadorSidra & { consulta: "producao" | "rebanhos" })[];

export const { extrair, transformar } = fonteSidra(FONTE, CONSULTAS, INDICADORES);
