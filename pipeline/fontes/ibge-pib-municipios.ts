// IBGE — Produto Interno Bruto dos Municípios (SIDRA, tabela 5938, referência 2010).
// Confirmado em 17/12/2026 nos metadados da tabela: anual, 2002–2023, nível N6. Para Floriano,
// a participação dos setores no valor adicionado só está publicada até 2021 (2022 e 2023 vêm
// como "...", que não geram linha).
import type { Fonte } from "../lote.ts";
import { fonteSidra, type IndicadorSidra } from "./sidra.ts";

export const CODIGO_FONTE = "ibge_pib_municipios";

export const FONTE: Fonte = {
  codigo: CODIGO_FONTE,
  nome: "Produto Interno Bruto dos Municípios",
  orgao: "IBGE",
  url: "https://sidra.ibge.gov.br/tabela/5938",
  licenca: "Dado público do IBGE; a tabela não indica licença específica. Cite a fonte.",
  periodicidade: "anual",
  descricao:
    "PIB a preços correntes e participação das atividades econômicas no valor adicionado bruto " +
    "do município (SIDRA, tabela 5938).",
};

export const CONSULTAS = {
  pib: { tabela: 5938, variaveis: [37, 516, 520, 6574, 528] },
} as const;

const SEM_INFLACAO =
  "Valores em reais correntes, sem correção pela inflação: comparar anos distantes exige cuidado.";
const SETORES =
  "Mostra o peso da atividade na economia do município. Agropecuária, indústria, serviços e administração pública somam 100%.";
const LIMITE_SETORES =
  "O IBGE publicou a divisão por atividade para os municípios só até 2021. É uma estimativa feita a partir de dados de várias pesquisas.";

const setor = (
  codigo: string,
  variavel: number,
  nome: string,
  descricao: string,
  ordem: number,
): IndicadorSidra & { consulta: "pib" } => ({
  consulta: "pib",
  variavel,
  codigo,
  nome,
  descricao,
  unidade: "%",
  formula: `Valor publicado pelo IBGE (tabela 5938, variável ${variavel}), sem transformação.`,
  como_ler: SETORES,
  limitacoes: LIMITE_SETORES,
  casas_decimais: 1,
  ordem,
});

export const INDICADORES = [
  {
    consulta: "pib",
    variavel: 37,
    fator: 0.001,
    codigo: "ibge_pib",
    nome: "Produto Interno Bruto (PIB)",
    descricao: "Valor de tudo o que foi produzido no município no ano, em milhões de reais.",
    unidade: "milhões de reais",
    formula: "PIB a preços correntes publicado pelo IBGE (tabela 5938, variável 37) ÷ 1.000.",
    como_ler: "Mede o tamanho da economia do município. Não diz como a renda é distribuída.",
    limitacoes: `${SEM_INFLACAO} O IBGE divulga o PIB dos municípios com cerca de dois anos de atraso.`,
    casas_decimais: 1,
    ordem: 10,
  },
  setor(
    "ibge_vab_agropecuaria",
    516,
    "Peso da agropecuária na economia",
    "Parte do valor adicionado bruto do município que vem da agropecuária.",
    20,
  ),
  setor(
    "ibge_vab_industria",
    520,
    "Peso da indústria na economia",
    "Parte do valor adicionado bruto do município que vem da indústria, inclusive construção e energia.",
    21,
  ),
  setor(
    "ibge_vab_servicos",
    6574,
    "Peso dos serviços na economia",
    "Parte do valor adicionado bruto do município que vem do comércio e dos serviços privados.",
    22,
  ),
  setor(
    "ibge_vab_administracao_publica",
    528,
    "Peso da administração pública na economia",
    "Parte do valor adicionado bruto do município que vem da administração, da saúde e da educação públicas e da seguridade social.",
    23,
  ),
] as const satisfies readonly (IndicadorSidra & { consulta: "pib" })[];

export const { extrair, transformar } = fonteSidra(FONTE, CONSULTAS, INDICADORES);
