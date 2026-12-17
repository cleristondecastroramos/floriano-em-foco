// INEP — Taxas de Rendimento Escolar (aprovação, reprovação e abandono), por município.
// Página oficial: https://www.gov.br/inep/pt-br/acesso-a-informacao/dados-abertos/indicadores-educacionais/taxas-de-rendimento-escolar
// Confirmado em 17/12/2026, arquivo por arquivo, de 2019 a 2025:
//   - um .zip por ano (cerca de 30 MB) com um .xlsx e um .ods de mesmo conteúdo
//   - uma planilha ("MUNICIPIOS "); título com o ano na linha 4; cabeçalho nas linhas 6 a 8,
//     igual em todos os anos (ver CABECALHO)
//   - uma linha por município, localização (Total, Urbana, Rural) e dependência administrativa
//     (Total, Federal, Estadual, Municipal, Privada, Pública); usamos Total e Total
//   - colunas I, J e T: aprovação nos anos iniciais, anos finais e ensino médio;
//     AS, AT e BD: abandono nas mesmas etapas; taxas em %, com uma casa decimal
//   - "--" quando não há matrícula na etapa
// O cabeçalho é conferido antes de ler os números: se o INEP mudar o leiaute, a carga falha
// em vez de gravar a coluna errada.
import { unzipSync } from "fflate";
import { z } from "zod";

import { buscarBytes } from "../http.ts";
import { anosDoInep } from "../inep-anos.ts";
import {
  periodoAnual,
  validarLote,
  type Fonte,
  type Indicador,
  type Lote,
  type Valor,
} from "../lote.ts";
import { abrirXlsx, type Linha } from "../xlsx.ts";

export const CODIGO_FONTE = "inep_taxas_rendimento";
const TERRITORIO = "2203909";

const BASE = "https://download.inep.gov.br/informacoes_estatisticas/indicadores_educacionais";
const urlPadrao = (ano: number) => `${BASE}/${ano}/tx_rend_municipios_${ano}.zip`;

/**
 * Endereço oficial de cada ano, copiado da página das taxas de rendimento. Para incluir um ano,
 * confira o arquivo e o cabeçalho e acrescente-o aqui.
 */
const ARQUIVOS: Readonly<Record<number, string>> = {
  2019: urlPadrao(2019),
  2020: urlPadrao(2020),
  2021: urlPadrao(2021),
  2022: urlPadrao(2022),
  2023: urlPadrao(2023),
  2024: urlPadrao(2024),
  2025: urlPadrao(2025),
};

/** Anos cujo arquivo e leiaute foram conferidos, em ordem. */
export const ANOS: readonly number[] = Object.keys(ARQUIVOS)
  .map(Number)
  .sort((a, b) => a - b);

export function urlDoAno(ano: number): string {
  const url = ARQUIVOS[ano];
  if (!url) throw new Error(`ano ${ano} das taxas de rendimento não conferido`);
  return url;
}

/** Anos a baixar: todos os conferidos, ou só os pedidos em INEP_ANOS (ex.: `INEP_ANOS=2026`). */
export const anosDaExecucao = (texto?: string) =>
  texto === undefined ? anosDoInep(ANOS) : anosDoInep(ANOS, texto);

/** Células do cabeçalho conferidas, sem espaços nas pontas. */
export const CABECALHO: Readonly<Record<string, string>> = {
  A6: "Ano",
  D6: "Código do Município",
  F6: "Localização",
  G6: "Dependência Administrativa",
  H6: "Taxa de Aprovação",
  Z6: "Taxa de Reprovação",
  AR6: "Taxa de Abandono",
  H7: "Ensino Fundamental de 8 e 9 anos",
  T7: "Ensino Médio",
  AR7: "Ensino Fundamental de 8 e 9 anos",
  BD7: "Ensino Médio",
  I8: "Anos Iniciais",
  J8: "Anos Finais",
  T8: "Total",
  AS8: "Anos Iniciais",
  AT8: "Anos Finais",
  BD8: "Total",
};
const COLUNAS_DADOS = ["A", "D", "E", "F", "G", "I", "J", "T", "AS", "AT", "BD"] as const;

const esquemaBruto = z.object({
  anos: z.array(
    z.object({
      ano: z.number().int(),
      titulo: z.string(),
      cabecalho: z.record(z.string(), z.string()),
      floriano: z.record(z.string(), z.string()),
    }),
  ),
});
export type Bruto = z.infer<typeof esquemaBruto>;

/** Extrai da planilha só o título, o cabeçalho conferido e a linha de Floriano (Total, Total). */
export function extrairAno(linhas: Linha[], ano: number): Bruto["anos"][number] {
  const porNumero = new Map(linhas.map((l) => [l.numero, l.celulas]));
  const cabecalho: Record<string, string> = {};
  for (const ref of Object.keys(CABECALHO)) {
    const [, coluna, numero] = /^([A-Z]+)(\d+)$/.exec(ref)!;
    cabecalho[ref] = porNumero.get(Number(numero))?.[coluna!] ?? "";
  }
  const linhasFloriano = linhas.filter(
    (l) =>
      l.celulas["D"]?.trim() === TERRITORIO &&
      l.celulas["F"]?.trim() === "Total" &&
      l.celulas["G"]?.trim() === "Total",
  );
  if (linhasFloriano.length !== 1) {
    throw new Error(`esperava 1 linha de Floriano (Total), achei ${linhasFloriano.length}`);
  }
  const floriano: Record<string, string> = {};
  for (const c of COLUNAS_DADOS) floriano[c] = linhasFloriano[0]!.celulas[c] ?? "";
  return { ano, titulo: porNumero.get(4)?.["A"] ?? "", cabecalho, floriano };
}

const INDICADORES: (Omit<
  Indicador,
  "eixo" | "granularidade" | "nivel_territorial" | "casas_decimais" | "unidade"
> & { coluna: string })[] = [
  {
    codigo: "inep_aprovacao_anos_iniciais",
    nome: "Aprovação nos anos iniciais",
    descricao: "Porcentagem de alunos do 1º ao 5º ano aprovados, em todas as escolas.",
    formula: "Taxas de Rendimento Escolar, Taxa de Aprovação, Anos Iniciais (Total, Total).",
    como_ler: "De cada 100 alunos matriculados, quantos foram aprovados no fim do ano.",
    limitacoes:
      "Inclui escolas públicas e privadas, urbanas e rurais. Aprovação, reprovação e " +
      "abandono somam 100%.",
    ordem: 90,
    coluna: "I",
  },
  {
    codigo: "inep_aprovacao_anos_finais",
    nome: "Aprovação nos anos finais",
    descricao: "Porcentagem de alunos do 6º ao 9º ano aprovados, em todas as escolas.",
    formula: "Taxas de Rendimento Escolar, Taxa de Aprovação, Anos Finais (Total, Total).",
    como_ler: "De cada 100 alunos matriculados, quantos foram aprovados no fim do ano.",
    limitacoes:
      "Inclui escolas públicas e privadas, urbanas e rurais. Aprovação, reprovação e " +
      "abandono somam 100%.",
    ordem: 100,
    coluna: "J",
  },
  {
    codigo: "inep_aprovacao_ensino_medio",
    nome: "Aprovação no ensino médio",
    descricao: "Porcentagem de alunos do ensino médio aprovados, em todas as escolas.",
    formula: "Taxas de Rendimento Escolar, Taxa de Aprovação, Ensino Médio, Total (Total, Total).",
    como_ler: "De cada 100 alunos matriculados, quantos foram aprovados no fim do ano.",
    limitacoes:
      "Inclui escolas públicas e privadas, urbanas e rurais. Aprovação, reprovação e " +
      "abandono somam 100%.",
    ordem: 110,
    coluna: "T",
  },
  {
    codigo: "inep_abandono_anos_iniciais",
    nome: "Abandono nos anos iniciais",
    descricao: "Porcentagem de alunos do 1º ao 5º ano que deixaram a escola durante o ano.",
    formula: "Taxas de Rendimento Escolar, Taxa de Abandono, Anos Iniciais (Total, Total).",
    como_ler: "De cada 100 alunos matriculados, quantos deixaram de frequentar a escola.",
    limitacoes:
      "Inclui escolas públicas e privadas, urbanas e rurais. Abandono não é evasão: o aluno " +
      "pode voltar a se matricular no ano seguinte.",
    ordem: 120,
    coluna: "AS",
  },
  {
    codigo: "inep_abandono_anos_finais",
    nome: "Abandono nos anos finais",
    descricao: "Porcentagem de alunos do 6º ao 9º ano que deixaram a escola durante o ano.",
    formula: "Taxas de Rendimento Escolar, Taxa de Abandono, Anos Finais (Total, Total).",
    como_ler: "De cada 100 alunos matriculados, quantos deixaram de frequentar a escola.",
    limitacoes:
      "Inclui escolas públicas e privadas, urbanas e rurais. Abandono não é evasão: o aluno " +
      "pode voltar a se matricular no ano seguinte.",
    ordem: 130,
    coluna: "AT",
  },
  {
    codigo: "inep_abandono_ensino_medio",
    nome: "Abandono no ensino médio",
    descricao: "Porcentagem de alunos do ensino médio que deixaram a escola durante o ano.",
    formula: "Taxas de Rendimento Escolar, Taxa de Abandono, Ensino Médio, Total (Total, Total).",
    como_ler: "De cada 100 alunos matriculados, quantos deixaram de frequentar a escola.",
    limitacoes:
      "Inclui escolas públicas e privadas, urbanas e rurais. Abandono não é evasão: o aluno " +
      "pode voltar a se matricular no ano seguinte.",
    ordem: 140,
    coluna: "BD",
  },
];

function lerTaxa(texto: string): Pick<Valor, "valor" | "situacao" | "observacao"> {
  const limpo = texto.trim();
  if (/^\d+(\.\d+)?$/.test(limpo)) {
    // A planilha guarda o número em ponto flutuante (80.900000000000006); o INEP divulga
    // as taxas com uma casa decimal.
    return { valor: Math.round(Number(limpo) * 10) / 10, situacao: "ok", observacao: null };
  }
  if (limpo === "--") {
    return { valor: null, situacao: "indisponivel", observacao: "sem matrícula na etapa" };
  }
  throw new Error(`célula inesperada nas taxas de rendimento: "${limpo}"`);
}

export const FONTE: Fonte = {
  codigo: CODIGO_FONTE,
  nome: "Taxas de Rendimento Escolar (Censo Escolar)",
  orgao: "INEP",
  url: "https://www.gov.br/inep/pt-br/acesso-a-informacao/dados-abertos/indicadores-educacionais/taxas-de-rendimento-escolar",
  licenca:
    "Conteúdo do portal do INEP sob Creative Commons Atribuição-SemDerivações 3.0; " +
    "os números são reproduzidos sem alteração, com citação da fonte.",
  periodicidade: "anual",
  descricao: "Aprovação e abandono escolar em Floriano, de todas as redes, por etapa.",
};

export function transformar(entrada: unknown): Lote {
  const bruto = esquemaBruto.parse(entrada);
  if (bruto.anos.length === 0) throw new Error("nenhum ano das taxas de rendimento foi lido");
  const valores: Valor[] = [];
  for (const a of bruto.anos) {
    if (
      !/Taxas de Rendimento Escolar por município/.test(a.titulo) ||
      !a.titulo.trim().endsWith(String(a.ano))
    ) {
      throw new Error(
        `título inesperado nas taxas de rendimento ${a.ano}: ${a.titulo.trim().slice(0, 100)}`,
      );
    }
    for (const [ref, esperado] of Object.entries(CABECALHO)) {
      if ((a.cabecalho[ref] ?? "").trim() !== esperado) {
        throw new Error(
          `leiaute das taxas de rendimento ${a.ano} mudou: ${ref} = "${a.cabecalho[ref] ?? ""}", ` +
            `esperado "${esperado}"`,
        );
      }
    }
    if (
      a.floriano["A"]?.trim() !== String(a.ano) ||
      a.floriano["E"]?.trim() !== "Floriano" ||
      a.floriano["D"]?.trim() !== TERRITORIO
    ) {
      throw new Error(`linha de Floriano inválida nas taxas de rendimento ${a.ano}`);
    }
    for (const ind of INDICADORES) {
      valores.push({
        indicador_codigo: ind.codigo,
        territorio_codigo: TERRITORIO,
        periodo: periodoAnual(a.ano),
        ...lerTaxa(a.floriano[ind.coluna] ?? ""),
      });
    }
  }

  return validarLote({
    fonte: FONTE,
    territorios: [],
    indicadores: INDICADORES.map(({ coluna: _c, ...r }) => ({
      ...r,
      eixo: "educacao",
      unidade: "%",
      granularidade: "anual",
      nivel_territorial: "municipio",
      casas_decimais: 1,
    })),
    valores,
  });
}

export async function extrair(
  opcoes: { baixar?: (url: string) => Promise<Uint8Array>; anos?: readonly number[] } = {},
): Promise<Bruto> {
  const baixar = opcoes.baixar ?? ((url: string) => buscarBytes(url));
  const anos: Bruto["anos"] = [];
  // Um ano por vez: o zip de cada ano sai da memória antes de baixar o próximo.
  for (const ano of opcoes.anos ?? anosDaExecucao()) {
    const zip = await baixar(urlDoAno(ano));
    const dentro = unzipSync(zip, { filter: (f) => f.name.toLowerCase().endsWith(".xlsx") });
    const arquivos = Object.values(dentro);
    if (arquivos.length !== 1) {
      throw new Error(
        `esperava 1 .xlsx no zip das taxas de rendimento ${ano}, achei ${arquivos.length}`,
      );
    }
    const pasta = abrirXlsx(arquivos[0]!);
    if (pasta.planilhas.length !== 1) {
      throw new Error(`esperava 1 planilha nas taxas de rendimento ${ano}`);
    }
    anos.push(extrairAno(pasta.lerPlanilha(pasta.planilhas[0]!), ano));
  }
  return { anos };
}
