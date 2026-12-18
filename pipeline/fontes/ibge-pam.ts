// IBGE — Produção Agrícola Municipal (PAM), SIDRA tabela 5457.
// Confirmado em 17/12/2026 nos metadados: anual, 1974–2025, nível N6; valor da produção em mil
// reais desde 1994. Usamos de 2002 em diante, como o PIB dos municípios.
import type { Fonte } from "../lote.ts";
import { fonteSidra, type IndicadorSidra } from "./sidra.ts";

export const CODIGO_FONTE = "ibge_pam";

export const FONTE: Fonte = {
  codigo: CODIGO_FONTE,
  nome: "Produção Agrícola Municipal (PAM)",
  orgao: "IBGE",
  url: "https://sidra.ibge.gov.br/tabela/5457",
  licenca: "Dado público do IBGE; a tabela não indica licença específica. Cite a fonte.",
  periodicidade: "anual",
  descricao:
    "Valor da produção das lavouras temporárias e permanentes do município (SIDRA, tabela 5457).",
};

export const CONSULTAS = {
  lavouras: { tabela: 5457, variaveis: [215], classificacao: "782[0]" },
} as const;

export const INDICADORES = [
  {
    consulta: "lavouras",
    variavel: 215,
    categoria: 0,
    fator: 0.001,
    desde: 2002,
    codigo: "ibge_pam_valor_lavouras",
    nome: "Valor da produção das lavouras",
    descricao:
      "Valor de tudo o que as lavouras do município colheram no ano (grãos, frutas, mandioca e outras), em milhões de reais.",
    unidade: "milhões de reais",
    formula: "Valor da produção, total das lavouras (tabela 5457, variável 215) ÷ 1.000.",
    como_ler:
      "Mostra a importância da agricultura. Varia muito com a chuva e com o preço dos produtos.",
    limitacoes:
      "Estimativa feita por informantes do IBGE no município, não por contagem. Valores em reais correntes, sem correção pela inflação.",
    casas_decimais: 1,
    ordem: 200,
  },
] as const satisfies readonly (IndicadorSidra & { consulta: "lavouras" })[];

export const { extrair, transformar } = fonteSidra(FONTE, CONSULTAS, INDICADORES);
