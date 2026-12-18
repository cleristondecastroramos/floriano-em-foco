// IBGE — Cadastro Central de Empresas (CEMPRE), SIDRA tabela 9509.
// Confirmado em 17/12/2026 nos metadados: anual, 2022–2024, nível N6. A tabela 1685 (2006–2021)
// usa outra metodologia (Floriano: 1.856 unidades locais em 2021 e 3.045 em 2022) e, por
// decisão do projeto, não é usada: as séries não se comparam.
import type { Fonte } from "../lote.ts";
import { fonteSidra, type IndicadorSidra } from "./sidra.ts";

export const CODIGO_FONTE = "ibge_cempre";

export const FONTE: Fonte = {
  codigo: CODIGO_FONTE,
  nome: "Cadastro Central de Empresas (CEMPRE)",
  orgao: "IBGE",
  url: "https://sidra.ibge.gov.br/tabela/9509",
  licenca: "Dado público do IBGE; a tabela não indica licença específica. Cite a fonte.",
  periodicidade: "anual",
  descricao:
    "Empresas e outras organizações formais com sede ou unidade no município, pessoas ocupadas e " +
    "salários (SIDRA, tabela 9509, 2022 em diante).",
};

export const CONSULTAS = {
  cempre: { tabela: 9509, variaveis: [706, 707, 708, 1606] },
} as const;

const LIMITE =
  "Só conta organizações formais (com CNPJ), inclusive órgãos públicos e entidades sem fins lucrativos; o trabalho informal não entra. A série começa em 2022, quando o IBGE mudou o método: não compare com números anteriores.";

export const INDICADORES = [
  {
    consulta: "cempre",
    variavel: 706,
    codigo: "ibge_cempre_unidades_locais",
    nome: "Empresas e organizações instaladas",
    descricao:
      "Número de unidades locais (endereços de empresas, órgãos públicos e entidades) em funcionamento no município.",
    unidade: "unidades locais",
    formula: "Valor publicado pelo IBGE (tabela 9509, variável 706), sem transformação.",
    como_ler: "Uma empresa com duas lojas na cidade conta como duas unidades locais.",
    limitacoes: LIMITE,
    casas_decimais: 0,
    ordem: 100,
  },
  {
    consulta: "cempre",
    variavel: 707,
    codigo: "ibge_cempre_pessoal_ocupado",
    nome: "Pessoas ocupadas em empresas e organizações",
    descricao:
      "Pessoas que trabalham nas unidades locais do município em 31 de dezembro, inclusive sócios e proprietários.",
    unidade: "pessoas",
    formula: "Valor publicado pelo IBGE (tabela 9509, variável 707), sem transformação.",
    como_ler: "Dá a dimensão do trabalho formal na cidade.",
    limitacoes: LIMITE,
    casas_decimais: 0,
    ordem: 110,
  },
  {
    consulta: "cempre",
    variavel: 708,
    codigo: "ibge_cempre_assalariados",
    nome: "Trabalhadores assalariados",
    descricao:
      "Pessoas com vínculo de emprego (carteira assinada ou servidores) nas unidades locais do município em 31 de dezembro.",
    unidade: "pessoas",
    formula: "Valor publicado pelo IBGE (tabela 9509, variável 708), sem transformação.",
    como_ler: "É a parte do pessoal ocupado que recebe salário.",
    limitacoes: LIMITE,
    casas_decimais: 0,
    ordem: 120,
  },
  {
    consulta: "cempre",
    variavel: 1606,
    codigo: "ibge_cempre_salario_medio",
    nome: "Salário médio mensal",
    descricao:
      "Média dos salários pagos aos assalariados das empresas e organizações do município, em salários mínimos.",
    unidade: "salários mínimos",
    formula: "Valor publicado pelo IBGE (tabela 9509, variável 1606), sem transformação.",
    como_ler:
      "Em salários mínimos, o número já desconta a mudança do valor do mínimo de um ano para outro.",
    limitacoes: `${LIMITE} É uma média: poucos salários altos puxam o valor para cima.`,
    casas_decimais: 1,
    ordem: 130,
  },
] as const satisfies readonly (IndicadorSidra & { consulta: "cempre" })[];

export const { extrair, transformar } = fonteSidra(FONTE, CONSULTAS, INDICADORES);
