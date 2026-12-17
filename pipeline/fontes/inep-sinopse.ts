// INEP — Sinopse Estatística da Educação Básica (Censo Escolar).
// Página oficial: https://www.gov.br/inep/pt-br/acesso-a-informacao/dados-abertos/sinopses-estatisticas/educacao-basica
// Confirmado em 16/12/2026 (2025) e em 17/12/2026 (2019 a 2024, arquivo por arquivo):
//   - cada ano tem um .zip (120 a 310 MB) com um .xlsx e um .ods de mesmo conteúdo; o nome do
//     arquivo mudou ao longo dos anos (ver ARQUIVOS)
//   - planilha "Educação Básica 1.1": matrículas por etapa, por município (coluna D = código IBGE)
//   - planilha "Educação Básica 3.1": estabelecimentos por etapa, por município
//   - colunas E (total), F (educação infantil), I (ensino fundamental), L (ensino médio),
//     iguais de 2019 a 2025; só a linha do cabeçalho muda (ver cabecalhoEsperado)
//   - notas do INEP: o mesmo aluno pode ter mais de uma matrícula; o mesmo estabelecimento pode
//     oferecer mais de uma etapa; só conta estabelecimentos em atividade na data de referência
//     (última quarta-feira de maio) e com ao menos uma matrícula.
// O cabeçalho é conferido antes de ler os números: se o INEP mudar o leiaute, a carga falha
// em vez de gravar a coluna errada.
import { unzipSync } from "fflate";
import { z } from "zod";

import { buscarBytes } from "../http.ts";
import {
  periodoAnual,
  validarLote,
  type Indicador,
  type Lote,
  type Valor,
  type Fonte,
} from "../lote.ts";
import { abrirXlsx, type Linha } from "../xlsx.ts";

export const CODIGO_FONTE = "inep_sinopse_educacao_basica";
const TERRITORIO = "2203909";

const DOWNLOAD = "https://download.inep.gov.br";
/**
 * Endereço oficial de cada ano, copiado da página da Sinopse. Para incluir um ano, confira o
 * arquivo, o título e o cabeçalho das planilhas 1.1 e 3.1 e acrescente-o aqui.
 */
const ARQUIVOS: Readonly<Record<number, string>> = {
  2019: `${DOWNLOAD}/informacoes_estatisticas/sinopses_estatisticas/sinopses_educacao_basica/sinopse_estatistica_educacao_basica_2019.zip`,
  2020: `${DOWNLOAD}/dados_abertos/sinopses_estatisticas/sinopses_estatisticas_censo_escolar_2020.zip`,
  2021: `${DOWNLOAD}/dados_abertos/sinopses_estatisticas/sinopses_estatisticas_censo_escolar_2021.zip`,
  2022: `${DOWNLOAD}/dados_abertos/sinopses_estatisticas/sinopses_estatisticas_censo_escolar_2022.zip`,
  2023: `${DOWNLOAD}/dados_abertos/sinopses_estatisticas/sinopse_estatistica_censo_escolar_2023.zip`,
  2024: `${DOWNLOAD}/dados_abertos/sinopses_estatisticas/sinopse_estatistica_censo_escolar_2024.zip`,
  2025: `${DOWNLOAD}/dados_abertos/sinopses_estatisticas/sinopse_estatistica_censo_escolar_2025.zip`,
};

/** Anos cujo arquivo e leiaute foram conferidos, em ordem. */
export const ANOS: readonly number[] = Object.keys(ARQUIVOS)
  .map(Number)
  .sort((a, b) => a - b);

export function urlDoAno(ano: number): string {
  const url = ARQUIVOS[ano];
  if (!url) throw new Error(`ano ${ano} da Sinopse não conferido (anos: ${ANOS.join(", ")})`);
  return url;
}

/**
 * Anos a baixar nesta execução. Cada ano custa de 120 a 310 MB de download; depois da carga
 * inicial, basta baixar o ano novo: `INEP_ANOS=2026`. Sem a variável, baixa todos.
 */
export function anosDaExecucao(texto: string | undefined = process.env["INEP_ANOS"]): number[] {
  if (!texto?.trim()) return [...ANOS];
  const anos = texto.split(",").map((t) => Number(t.trim()));
  const invalidos = anos.filter((a) => !ANOS.includes(a));
  if (invalidos.length > 0 || anos.length === 0) {
    throw new Error(`INEP_ANOS inválido: "${texto}" (anos conferidos: ${ANOS.join(", ")})`);
  }
  return [...new Set(anos)].sort((a, b) => a - b);
}

const TABELAS = {
  matriculas: {
    planilha: "Educação Básica 1.1",
    titulo: "Número de Matrículas da Educação Básica",
  },
  escolas: {
    planilha: "Educação Básica 3.1",
    titulo: "Número de Estabelecimentos da Educação Básica",
  },
} as const;
type Tabela = keyof typeof TABELAS;

// Células do cabeçalho conferidas (texto sem as chamadas numéricas de nota).
// De 2022 em diante os subtotais das etapas ficam na linha 10. De 2019 a 2021 ficam na
// linha 9, e na tabela 3.1 o "Total" geral fica em E8. As colunas de dados não mudam.
const ETAPAS = { F8: "Educação Infantil", I8: "Ensino Fundamental", L8: "Ensino Médio" };
const LINHA_10 = {
  D6: "Código do Município",
  E7: "Total",
  ...ETAPAS,
  F10: "Total",
  I10: "Total",
  L10: "Total",
};
const LINHA_9 = { ...ETAPAS, F9: "Total", I9: "Total", L9: "Total" };

export function cabecalhoEsperado(ano: number, tabela: Tabela): Readonly<Record<string, string>> {
  if (ano >= 2022) return LINHA_10;
  if (tabela === "matriculas") return { D6: "Código do Município", E7: "Total", ...LINHA_9 };
  return { D6: "Código do Município", E8: "Total", ...LINHA_9 };
}
const COLUNAS_DADOS = ["C", "D", "E", "F", "I", "L"] as const;

const esquemaTabela = z.object({
  cabecalho: z.record(z.string(), z.string()),
  floriano: z.record(z.string(), z.string()),
});
const esquemaBruto = z.object({
  anos: z.array(
    z.object({
      ano: z.number().int(),
      matriculas: esquemaTabela,
      escolas: esquemaTabela,
    }),
  ),
});
export type Bruto = z.infer<typeof esquemaBruto>;

/** Tira a chamada de nota do fim do texto: "Total5" e "Total1-4" viram "Total". */
const semNota = (texto: string) =>
  texto
    .trim()
    .replace(/\d+(-\d+)?$/, "")
    .trim();

/** Extrai de uma planilha só o cabeçalho conferido e a linha de Floriano. */
export function extrairTabela(linhas: Linha[], tabela: Tabela, ano: number) {
  const porNumero = new Map(linhas.map((l) => [l.numero, l.celulas]));
  const titulo = porNumero.get(4)?.["A"] ?? "";
  if (!titulo.includes(TABELAS[tabela].titulo) || !titulo.trim().endsWith(String(ano))) {
    throw new Error(`título inesperado em "${TABELAS[tabela].planilha}": ${titulo.slice(0, 120)}`);
  }
  const cabecalho: Record<string, string> = {};
  for (const ref of Object.keys(cabecalhoEsperado(ano, tabela))) {
    const [, coluna, numero] = /^([A-Z]+)(\d+)$/.exec(ref)!;
    cabecalho[ref] = porNumero.get(Number(numero))?.[coluna!] ?? "";
  }
  const linhasFloriano = linhas.filter((l) => l.celulas["D"]?.trim() === TERRITORIO);
  if (linhasFloriano.length !== 1) {
    throw new Error(`esperava 1 linha de Floriano, achei ${linhasFloriano.length}`);
  }
  const floriano: Record<string, string> = {};
  for (const c of COLUNAS_DADOS) floriano[c] = linhasFloriano[0]!.celulas[c] ?? "";
  return { cabecalho, floriano };
}

const INDICADORES: (Omit<
  Indicador,
  "eixo" | "granularidade" | "nivel_territorial" | "casas_decimais"
> & { tabela: Tabela; coluna: string })[] = [
  {
    codigo: "inep_matriculas_educacao_basica",
    nome: "Matrículas na educação básica",
    descricao: "Matrículas em todas as escolas do município, públicas e privadas.",
    unidade: "matrículas",
    formula: "Sinopse do Censo Escolar, tabela 1.1, coluna Total.",
    como_ler: "Inclui educação infantil, ensino fundamental e médio, EJA e educação profissional.",
    limitacoes:
      "O mesmo aluno pode ter mais de uma matrícula. Não inclui atividade complementar " +
      "nem atendimento educacional especializado (AEE).",
    ordem: 10,
    tabela: "matriculas",
    coluna: "E",
  },
  {
    codigo: "inep_matriculas_educacao_infantil",
    nome: "Matrículas na educação infantil",
    descricao: "Matrículas em creches e pré-escolas, públicas e privadas.",
    unidade: "matrículas",
    formula: "Sinopse do Censo Escolar, tabela 1.1, Educação Infantil, coluna Total.",
    como_ler: "Soma creche (até 3 anos) e pré-escola (4 e 5 anos).",
    limitacoes: "O mesmo aluno pode ter mais de uma matrícula.",
    ordem: 20,
    tabela: "matriculas",
    coluna: "F",
  },
  {
    codigo: "inep_matriculas_ensino_fundamental",
    nome: "Matrículas no ensino fundamental",
    descricao: "Matrículas do 1º ao 9º ano, em escolas públicas e privadas.",
    unidade: "matrículas",
    formula: "Sinopse do Censo Escolar, tabela 1.1, Ensino Fundamental, coluna Total.",
    como_ler: "Soma os anos iniciais (1º ao 5º) e os anos finais (6º ao 9º).",
    limitacoes: "Não inclui a EJA de nível fundamental, que é contada à parte.",
    ordem: 30,
    tabela: "matriculas",
    coluna: "I",
  },
  {
    codigo: "inep_matriculas_ensino_medio",
    nome: "Matrículas no ensino médio",
    descricao: "Matrículas no ensino médio, em escolas públicas e privadas.",
    unidade: "matrículas",
    formula: "Sinopse do Censo Escolar, tabela 1.1, Ensino Médio, coluna Total.",
    como_ler: "Inclui o ensino médio regular, o normal/magistério e o articulado ao técnico.",
    limitacoes: "Não inclui a EJA de nível médio, que é contada à parte.",
    ordem: 40,
    tabela: "matriculas",
    coluna: "L",
  },
  {
    codigo: "inep_escolas_educacao_basica",
    nome: "Escolas de educação básica",
    descricao: "Estabelecimentos de educação básica em atividade, públicos e privados.",
    unidade: "escolas",
    formula: "Sinopse do Censo Escolar, tabela 3.1, coluna Total.",
    como_ler: "Conta cada escola uma vez, mesmo que ofereça várias etapas de ensino.",
    limitacoes:
      "Só conta escolas em atividade na data de referência do Censo (última quarta-feira " +
      "de maio) e com ao menos uma matrícula.",
    ordem: 50,
    tabela: "escolas",
    coluna: "E",
  },
];

function lerNumero(texto: string): Pick<Valor, "valor" | "situacao" | "observacao"> {
  const limpo = texto.trim();
  if (/^\d+(\.0+)?$/.test(limpo)) return { valor: Number(limpo), situacao: "ok", observacao: null };
  return { valor: null, situacao: "indisponivel", observacao: `célula na Sinopse: "${limpo}"` };
}

export const FONTE: Fonte = {
  codigo: CODIGO_FONTE,
  nome: "Sinopse Estatística da Educação Básica (Censo Escolar)",
  orgao: "INEP",
  url: "https://www.gov.br/inep/pt-br/acesso-a-informacao/dados-abertos/sinopses-estatisticas/educacao-basica",
  licenca:
    "Conteúdo do portal do INEP sob Creative Commons Atribuição-SemDerivações 3.0; " +
    "os números são reproduzidos sem alteração, com citação da fonte.",
  periodicidade: "anual (data de referência: última quarta-feira de maio)",
  descricao: "Matrículas e escolas de educação básica de Floriano, de todas as redes.",
};

export function transformar(entrada: unknown): Lote {
  const bruto = esquemaBruto.parse(entrada);
  if (bruto.anos.length === 0) throw new Error("nenhum ano da Sinopse foi lido");
  const valores: Valor[] = [];
  for (const a of bruto.anos) {
    for (const tabela of ["matriculas", "escolas"] as const) {
      const { cabecalho, floriano } = a[tabela];
      for (const [ref, esperado] of Object.entries(cabecalhoEsperado(a.ano, tabela))) {
        if (semNota(cabecalho[ref] ?? "") !== esperado) {
          throw new Error(
            `leiaute da Sinopse ${a.ano} mudou: ${TABELAS[tabela].planilha} ${ref} = ` +
              `"${cabecalho[ref] ?? ""}", esperado "${esperado}"`,
          );
        }
      }
      if (floriano["C"]?.trim() !== "Floriano" || floriano["D"]?.trim() !== TERRITORIO) {
        throw new Error(`linha de Floriano inválida na Sinopse ${a.ano}`);
      }
    }
    for (const ind of INDICADORES) {
      valores.push({
        indicador_codigo: ind.codigo,
        territorio_codigo: TERRITORIO,
        periodo: periodoAnual(a.ano),
        ...lerNumero(a[ind.tabela].floriano[ind.coluna] ?? ""),
      });
    }
  }

  return validarLote({
    fonte: FONTE,
    territorios: [],
    indicadores: INDICADORES.map(({ tabela: _t, coluna: _c, ...r }) => ({
      ...r,
      eixo: "educacao",
      granularidade: "anual",
      nivel_territorial: "municipio",
      casas_decimais: 0,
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
      throw new Error(`esperava 1 .xlsx no zip da Sinopse ${ano}, achei ${arquivos.length}`);
    }
    const pasta = abrirXlsx(arquivos[0]!);
    anos.push({
      ano,
      matriculas: extrairTabela(pasta.lerPlanilha(TABELAS.matriculas.planilha), "matriculas", ano),
      escolas: extrairTabela(pasta.lerPlanilha(TABELAS.escolas.planilha), "escolas", ano),
    });
  }
  return { anos };
}
