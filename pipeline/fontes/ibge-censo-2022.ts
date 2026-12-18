// IBGE — Censo Demográfico 2022: indicadores de Floriano por bairro, por situação do domicílio
// (urbana/rural) e do município inteiro.
//
// Duas origens, conferidas em 17/12/2026:
// - Bairros: "Agregados por bairros" (resultados do universo agregados por setores censitários),
//   arquivos nacionais em CSV; guardamos só as linhas de Floriano (CD_BAIRRO 2203909xxx).
//   https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/Agregados_por_Setores_Censitarios/
//   Dicionário: dicionario_de_dados_agregados_por_setores_censitarios_20261113.xlsx
//   Rendimento do responsável: pasta Agregados_por_Setores_Censitarios_Rendimento_do_Responsavel
//   (dicionário dicionario_de_dados_renda_responsavel_20260508.xlsx).
// - Situação (urbana/rural) e município: tabelas do SIDRA pela API de agregados v3
//   (https://servicodados.ibge.gov.br/api/docs/agregados?versao=3), sem somar setores.
//
// Os arquivos por bairro e as tabelas do SIDRA são produtos diferentes do mesmo Censo: os
// números podem diferir um pouco (ver limitações de cada indicador e docs/dicionario-de-dados.md).
import { unzipSync } from "fflate";
import { z } from "zod";

import { buscarBytes, buscarJson } from "../http.ts";
import {
  periodoAnual,
  validarLote,
  type Fonte,
  type Indicador,
  type Lote,
  type Valor,
} from "../lote.ts";
import { lerCelula } from "./ibge-populacao.ts";

export const CODIGO_FONTE = "ibge_censo_2022";
const MUNICIPIO = "2203909";
const URBANA = `${MUNICIPIO}_urbana`;
const RURAL = `${MUNICIPIO}_rural`;
const PERIODO = periodoAnual("2022");
const ANO_MALHA = 2022;

const FTP = "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022";
const BAIRROS = `${FTP}/Agregados_por_Setores_Censitarios/Agregados_por_Bairro_csv`;
const RENDA = `${FTP}/Agregados_por_Setores_Censitarios_Rendimento_do_Responsavel`;

/**
 * Arquivos por bairro e colunas usadas. A data no nome do arquivo é a revisão do IBGE: se o IBGE
 * publicar outra revisão, o nome muda, o download falha e o endereço deve ser atualizado aqui.
 */
export const ARQUIVOS = {
  basico: {
    url: `${BAIRROS}/Agregados_por_bairros_basico_BR_20260520.zip`,
    chave: "CD_BAIRRO",
    colunas: ["NM_BAIRRO", "v0001"],
  },
  domicilio1: {
    url: `${BAIRROS}/Agregados_por_bairros_caracteristicas_domicilio1_BR_20261021.zip`,
    chave: "CD_BAIRRO",
    colunas: ["V00001", "V00005"],
  },
  domicilio2: {
    url: `${BAIRROS}/Agregados_por_bairros_caracteristicas_domicilio2_BR_20250417.zip`,
    chave: "CD_BAIRRO",
    colunas: ["V00111", "V00309", "V00310", "V00311", "V00397", "V00398"],
  },
  alfabetizacao: {
    url: `${BAIRROS}/Agregados_por_bairros_alfabetizacao_BR.zip`,
    chave: "CD_BAIRRO",
    // V00644–V00656: pessoas de 15 anos ou mais por faixa; V00748–V00760: alfabetizadas.
    colunas: [...faixa(644, 656), ...faixa(748, 760)],
  },
  demografia: {
    url: `${BAIRROS}/Agregados_por_bairros_demografia_BR.zip`,
    chave: "CD_BAIRRO",
    colunas: ["V01007", "V01008", "V01031", "V01032", "V01033", "V01040", "V01041"],
  },
  renda: {
    url: `${RENDA}/Agregados_por_bairros_renda_responsavel_BR_20260508_csv.zip`,
    chave: "CD_BAIRRO",
    colunas: ["V06004", "V06006"],
  },
  rendaMunicipio: {
    url: `${RENDA}/Agregados_por_municipios_renda_responsavel_BR_20260508_csv.zip`,
    chave: "CD_MUN",
    colunas: ["V06004", "V06006"],
  },
} as const;

type NomeArquivo = keyof typeof ARQUIVOS;

function faixa(de: number, ate: number): string[] {
  return Array.from({ length: ate - de + 1 }, (_, i) => `V00${de + i}`);
}

/** Consultas ao SIDRA: período 2022, Floriano, situação Total/Urbana/Rural (classificação 1). */
export const CONSULTAS = {
  populacao: { tabela: 9923, variaveis: "93", classificacao: "1[all]" },
  domicilios: { tabela: 9922, variaveis: "381|5930", classificacao: "1[all]" },
  alfabetizacao: {
    tabela: 10091,
    variaveis: "2513",
    classificacao: "1[all]|2[6794]|58[95253]|2661[32776]",
  },
  idade: { tabela: 10097, variaveis: "9175|10613|8845", classificacao: "1[all]|2661[32776]" },
  agua: {
    tabela: 10103,
    variaveis: "381",
    classificacao: "1[all]|301[72053,31471]|2661[32776]",
  },
  esgotoLixo: {
    tabela: 10099,
    variaveis: "381",
    classificacao: "1[all]|2037[73829]|11558[46292,77577]|67[10972,73827]|2661[32776]",
  },
} as const;

type NomeConsulta = keyof typeof CONSULTAS;

export const urlDaConsulta = ({
  tabela,
  variaveis,
  classificacao,
}: (typeof CONSULTAS)[NomeConsulta]) =>
  `https://servicodados.ibge.gov.br/api/v3/agregados/${tabela}/periodos/2022/variaveis/` +
  `${variaveis}?localidades=N6[${MUNICIPIO}]&classificacao=${classificacao}`;

const SITUACOES: Record<string, string> = { "6795": MUNICIPIO, "1": URBANA, "2": RURAL };

// ---------------------------------------------------------------------------------------------
// Entrada (o que extrair() devolve e o que a fixture guarda)

const esquemaArquivo = z.object({
  url: z.url(),
  publicado_em: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  linhas: z.array(z.record(z.string(), z.string())).min(1),
});

const esquemaSidra = z.array(
  z.object({
    id: z.string(),
    resultados: z.array(
      z.object({
        classificacoes: z.array(
          z.object({ id: z.string(), categoria: z.record(z.string(), z.string()) }),
        ),
        series: z.array(
          z.object({
            localidade: z.object({ id: z.string() }),
            serie: z.record(z.string(), z.string()),
          }),
        ),
      }),
    ),
  }),
);

const esquemaEntrada = z.object({
  arquivos: z.object(
    Object.fromEntries(Object.keys(ARQUIVOS).map((k) => [k, esquemaArquivo])) as Record<
      NomeArquivo,
      typeof esquemaArquivo
    >,
  ),
  sidra: z.object(
    Object.fromEntries(Object.keys(CONSULTAS).map((k) => [k, esquemaSidra])) as Record<
      NomeConsulta,
      typeof esquemaSidra
    >,
  ),
});

export type Entrada = z.infer<typeof esquemaEntrada>;

// ---------------------------------------------------------------------------------------------
// Leitura dos CSVs do IBGE (separador ";", campos entre aspas, codificação Latin-1)

/** Linhas de um CSV do IBGE cuja chave começa com o código de Floriano, só com as colunas pedidas. */
export function filtrarCsv(
  texto: string,
  chave: string,
  colunas: readonly string[],
): Record<string, string>[] {
  const campos = (linha: string) => linha.split(";").map((c) => c.replace(/^"(.*)"$/, "$1"));
  const [cabecalho, ...resto] = texto.split(/\r?\n/);
  const nomes = campos(cabecalho ?? "");
  const indices = [chave, ...colunas].map((c) => {
    const i = nomes.indexOf(c);
    if (i === -1) throw new Error(`coluna ${c} ausente no arquivo do IBGE`);
    return i;
  });
  const saida: Record<string, string>[] = [];
  for (const linha of resto) {
    if (!linha.startsWith(`"${MUNICIPIO}`) && !linha.startsWith(MUNICIPIO)) continue;
    const valores = campos(linha);
    // Um ";" dentro de um nome deslocaria as colunas: melhor parar do que ler o número errado.
    if (valores.length !== nomes.length)
      throw new Error(`linha com colunas a mais ou a menos: ${linha.slice(0, 40)}`);
    saida.push(
      Object.fromEntries(indices.map((i, k) => [[chave, ...colunas][k]!, valores[i] ?? ""])),
    );
  }
  return saida;
}

async function baixarArquivo(nome: NomeArquivo, fetchImpl: typeof fetch) {
  const { url, chave, colunas } = ARQUIVOS[nome];
  const cabeca = await fetchImpl(url, { method: "HEAD", signal: AbortSignal.timeout(60_000) });
  const data = cabeca.headers.get("last-modified");
  if (!data) throw new Error(`o IBGE não informou a data do arquivo ${url}`);
  const zip = unzipSync(await buscarBytes(url, { fetchImpl }), {
    filter: (f) => f.name.endsWith(".csv"),
  });
  const csvs = Object.values(zip);
  if (csvs.length !== 1) throw new Error(`esperava 1 CSV em ${url}, veio ${csvs.length}`);
  const texto = new TextDecoder("latin1").decode(csvs[0]);
  return {
    url,
    publicado_em: new Date(data).toISOString().slice(0, 10),
    linhas: filtrarCsv(texto, chave, colunas),
  };
}

export async function extrair(fetchImpl: typeof fetch = fetch): Promise<Entrada> {
  const arquivos = {} as Entrada["arquivos"];
  for (const nome of Object.keys(ARQUIVOS) as NomeArquivo[]) {
    arquivos[nome] = await baixarArquivo(nome, fetchImpl);
  }
  const sidra = {} as Entrada["sidra"];
  for (const nome of Object.keys(CONSULTAS) as NomeConsulta[]) {
    sidra[nome] = esquemaSidra.parse(
      await buscarJson(urlDaConsulta(CONSULTAS[nome]), { fetchImpl }),
    );
  }
  return { arquivos, sidra };
}

// ---------------------------------------------------------------------------------------------
// Cálculo

type Celula = Pick<Valor, "valor" | "situacao" | "observacao">;

/** Número de um CSV do IBGE ("1213", "2,5"); "X" é sigilo. Outros símbolos interrompem a carga. */
export function lerNumeroCsv(texto: string, contexto: string): Celula {
  const limpo = texto.trim();
  if (/^-?\d+(,\d+)?$/.test(limpo)) {
    return { valor: Number(limpo.replace(",", ".")), situacao: "ok", observacao: null };
  }
  if (limpo === "X")
    return { valor: null, situacao: "suprimido", observacao: 'símbolo do IBGE: "X"' };
  throw new Error(`valor inesperado "${texto}" em ${contexto}`);
}

const arredondar = (x: number) => Math.round(x * 10_000) / 10_000;

/** Combina células: suprimido vence indisponível, que vence ok. */
function combinar(celulas: Celula[], calcular: (v: number[]) => number | null): Celula {
  const suprimida = celulas.find((c) => c.situacao === "suprimido");
  if (suprimida) return { valor: null, situacao: "suprimido", observacao: suprimida.observacao };
  const ausente = celulas.find((c) => c.situacao !== "ok");
  if (ausente) return { valor: null, situacao: "indisponivel", observacao: ausente.observacao };
  const r = calcular(celulas.map((c) => c.valor!));
  return r === null || !Number.isFinite(r)
    ? { valor: null, situacao: "indisponivel", observacao: "denominador igual a zero" }
    : { valor: arredondar(r), situacao: "ok", observacao: null };
}

const soma = (v: number[]) => v.reduce((a, b) => a + b, 0);

/** (soma do numerador) / (soma do denominador) × fator. */
function razao(num: Celula[], den: Celula[], fator = 100): Celula {
  return combinar([...num, ...den], (v) => {
    const d = soma(v.slice(num.length));
    return d === 0 ? null : (soma(v.slice(0, num.length)) / d) * fator;
  });
}

/** Valores do SIDRA indexados por variável e categorias ("381|1|31471"), um por situação. */
function indexarSidra(resposta: z.infer<typeof esquemaSidra>): Map<string, Celula> {
  const indice = new Map<string, Celula>();
  for (const variavel of resposta) {
    for (const resultado of variavel.resultados) {
      const categorias = resultado.classificacoes
        .filter((c) => c.id !== "1")
        .map((c) => Object.keys(c.categoria)[0]!)
        .sort();
      const situacao = Object.keys(
        resultado.classificacoes.find((c) => c.id === "1")?.categoria ?? {},
      )[0];
      const territorio = situacao ? SITUACOES[situacao] : undefined;
      if (!territorio) throw new Error(`situação do domicílio ausente ou inesperada: ${situacao}`);
      for (const serie of resultado.series) {
        if (serie.localidade.id !== MUNICIPIO) {
          throw new Error(`localidade inesperada no SIDRA: ${serie.localidade.id}`);
        }
        const celula = serie.serie["2022"];
        if (celula === undefined) throw new Error("o SIDRA não trouxe o ano de 2022");
        indice.set([variavel.id, territorio, ...categorias].join("|"), lerCelula(celula));
      }
    }
  }
  return indice;
}

function pegar(indice: Map<string, Celula>, chave: string): Celula {
  const celula = indice.get(chave);
  if (!celula) throw new Error(`o SIDRA não trouxe ${chave}`);
  return celula;
}

// ---------------------------------------------------------------------------------------------
// Indicadores

const LIMITACAO_PRODUTOS =
  "Por bairro, o número vem dos agregados por setores censitários do IBGE; para o município e " +
  "para as áreas urbana e rural, das tabelas oficiais do SIDRA. São produtos diferentes do mesmo " +
  "Censo e podem diferir um pouco. A soma dos bairros não dá a área urbana: 3 setores urbanos " +
  "não pertencem a nenhum bairro, e a área rural não tem bairros.";

const base = {
  granularidade: "anual",
  nivel_territorial: "bairro",
} as const;

export const INDICADORES = [
  {
    ...base,
    codigo: "censo_populacao",
    eixo: "contexto",
    nome: "População no Censo 2022",
    descricao: "Pessoas que moravam no lugar na data de referência do Censo 2022.",
    unidade: "pessoas",
    formula:
      "Bairros: variável v0001 (total de pessoas). Município e áreas: SIDRA, tabela 9923 " +
      "(população residente por situação do domicílio).",
    como_ler: "Mostra onde as pessoas moram e dá escala aos outros números do Censo.",
    limitacoes: LIMITACAO_PRODUTOS,
    casas_decimais: 0,
    ordem: 200,
  },
  {
    ...base,
    codigo: "censo_domicilios",
    eixo: "contexto",
    nome: "Domicílios ocupados no Censo 2022",
    descricao: "Domicílios particulares permanentes ocupados (casas e apartamentos com moradores).",
    unidade: "domicílios",
    formula:
      "Bairros: variável V00001 (domicílios particulares permanentes ocupados). Município e " +
      "áreas: SIDRA, tabela 9922, variável 381.",
    como_ler: "É a base dos indicadores de água, esgoto e lixo.",
    limitacoes: LIMITACAO_PRODUTOS,
    casas_decimais: 0,
    ordem: 210,
  },
  {
    ...base,
    codigo: "censo_moradores_por_domicilio",
    eixo: "contexto",
    nome: "Moradores por domicílio",
    descricao: "Média de moradores nos domicílios particulares permanentes ocupados.",
    unidade: "moradores",
    formula:
      "Bairros: V00005 (moradores) ÷ V00001 (domicílios). Município e áreas: SIDRA, tabela " +
      "9922, variável 5930.",
    como_ler: "Valores maiores indicam casas mais cheias.",
    limitacoes: LIMITACAO_PRODUTOS,
    casas_decimais: 2,
    ordem: 220,
  },
  {
    ...base,
    codigo: "censo_alfabetizacao_15_mais",
    eixo: "educacao",
    nome: "Taxa de alfabetização (15 anos ou mais)",
    descricao: "Parte das pessoas de 15 anos ou mais que sabem ler e escrever um bilhete simples.",
    unidade: "%",
    formula:
      "Bairros: pessoas alfabetizadas de 15 anos ou mais (V00748 a V00760) ÷ pessoas de 15 anos " +
      "ou mais (V00644 a V00656) × 100. Município e áreas: SIDRA, tabela 10091, variável 2513.",
    como_ler: "Quanto mais perto de 100%, menos adultos sem saber ler e escrever.",
    limitacoes: LIMITACAO_PRODUTOS,
    casas_decimais: 1,
    ordem: 300,
  },
  {
    ...base,
    codigo: "censo_agua_rede_geral",
    eixo: "contexto",
    nome: "Domicílios com água da rede geral",
    descricao:
      "Parte dos domicílios ocupados cuja principal forma de abastecimento de água é a rede geral de distribuição.",
    unidade: "%",
    formula:
      "Bairros: V00111 ÷ V00001 × 100. Município e áreas: SIDRA, tabela 10103 (rede geral de " +
      "distribuição ÷ total de domicílios particulares permanentes ocupados × 100).",
    como_ler: "Quanto maior, mais casas ligadas à rede de água.",
    limitacoes: LIMITACAO_PRODUTOS,
    casas_decimais: 1,
    ordem: 230,
  },
  {
    ...base,
    codigo: "censo_esgoto_rede_ou_fossa_septica",
    eixo: "contexto",
    nome: "Domicílios com esgoto por rede ou fossa séptica",
    descricao:
      "Parte dos domicílios ocupados cujo esgoto vai para a rede geral, a rede pluvial ou uma fossa séptica ou fossa filtro.",
    unidade: "%",
    formula:
      "Bairros: (V00309 + V00310 + V00311) ÷ V00001 × 100. Município e áreas: SIDRA, tabela " +
      "10099 (categoria 'rede geral ou pluvial ou fossa séptica ou fossa filtro' ÷ total × 100).",
    como_ler: "Quanto maior, mais casas com destino adequado do esgoto.",
    limitacoes: `${LIMITACAO_PRODUTOS} A fossa séptica conta mesmo quando não está ligada à rede.`,
    casas_decimais: 1,
    ordem: 240,
  },
  {
    ...base,
    codigo: "censo_lixo_coletado",
    eixo: "contexto",
    nome: "Domicílios com lixo coletado",
    descricao:
      "Parte dos domicílios ocupados com lixo coletado em casa ou depositado em caçamba do serviço de limpeza.",
    unidade: "%",
    formula:
      "Bairros: (V00397 + V00398) ÷ V00001 × 100. Município e áreas: SIDRA, tabela 10099 " +
      "(categoria 'coletado no domicílio ou depositado em caçamba' ÷ total × 100).",
    como_ler: "Quanto maior, mais casas atendidas pela coleta de lixo.",
    limitacoes: LIMITACAO_PRODUTOS,
    casas_decimais: 1,
    ordem: 250,
  },
  {
    ...base,
    codigo: "censo_indice_envelhecimento",
    eixo: "contexto",
    nome: "Índice de envelhecimento",
    descricao: "Pessoas de 60 anos ou mais para cada 100 pessoas de 0 a 14 anos.",
    unidade: "idosos por 100 jovens",
    formula:
      "Bairros: (V01040 + V01041) ÷ (V01031 + V01032 + V01033) × 100. Município e áreas: SIDRA, " +
      "tabela 10097, variável 9175.",
    como_ler: "Acima de 100, há mais idosos do que crianças e adolescentes.",
    limitacoes:
      `${LIMITACAO_PRODUTOS} Por bairro, o cálculo usa os moradores em domicílios; no arquivo ` +
      "municipal dos agregados, a mesma conta dá 74,63, e o SIDRA publica 74,71.",
    casas_decimais: 1,
    ordem: 260,
  },
  {
    ...base,
    codigo: "censo_razao_sexo",
    eixo: "contexto",
    nome: "Razão de sexo",
    descricao: "Homens para cada 100 mulheres.",
    unidade: "homens por 100 mulheres",
    formula:
      "Bairros: V01007 ÷ V01008 × 100. Município e áreas: SIDRA, tabela 10097, variável 8845.",
    como_ler: "Abaixo de 100, há mais mulheres do que homens.",
    limitacoes: LIMITACAO_PRODUTOS,
    casas_decimais: 1,
    ordem: 270,
  },
  {
    ...base,
    codigo: "censo_idade_mediana",
    eixo: "contexto",
    nome: "Idade mediana",
    descricao: "Idade que divide a população ao meio: metade é mais nova e metade é mais velha.",
    unidade: "anos",
    nivel_territorial: "situacao",
    formula: "SIDRA, tabela 10097, variável 10613.",
    como_ler: "Quanto maior, mais envelhecida a população.",
    limitacoes:
      "Só existe para o município e para as áreas urbana e rural: os arquivos por bairro trazem " +
      "faixas de idade, que não permitem calcular a mediana exata.",
    casas_decimais: 0,
    ordem: 280,
  },
  {
    ...base,
    codigo: "censo_rendimento_medio_responsavel",
    eixo: "contexto",
    nome: "Rendimento médio do responsável pelo domicílio",
    descricao:
      "Rendimento nominal médio mensal das pessoas responsáveis por domicílios particulares permanentes ocupados, entre as que têm rendimento.",
    unidade: "R$",
    formula:
      "Variável V06004 dos agregados de rendimento do responsável, por bairro e por município.",
    como_ler: "Média em reais de 2022, sem correção pela inflação.",
    limitacoes:
      "Não há valor oficial por área urbana e rural. Média é puxada por rendimentos muito altos; " +
      "compare com a mediana.",
    casas_decimais: 2,
    ordem: 290,
  },
  {
    ...base,
    codigo: "censo_rendimento_mediano_responsavel",
    eixo: "contexto",
    nome: "Rendimento mediano do responsável pelo domicílio",
    descricao:
      "Valor que divide ao meio os rendimentos mensais das pessoas responsáveis por domicílios, entre as que têm rendimento.",
    unidade: "R$",
    formula:
      "Variável V06006 dos agregados de rendimento do responsável, por bairro e por município.",
    como_ler: "Metade dos responsáveis ganha até esse valor. Reais de 2022, sem correção.",
    limitacoes: "Não há valor oficial por área urbana e rural.",
    casas_decimais: 2,
    ordem: 295,
  },
] satisfies Indicador[];

export const FONTE: Fonte = {
  codigo: CODIGO_FONTE,
  nome: "Censo Demográfico 2022",
  orgao: "IBGE",
  url: "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/",
  licenca: "Dado público do IBGE; cite a fonte.",
  periodicidade: "decenal",
  descricao:
    "Resultados do Censo 2022 para Floriano: por bairro (agregados por setores censitários) e " +
    "para o município e as áreas urbana e rural (tabelas do SIDRA 9922, 9923, 10091, 10097, " +
    "10099 e 10103).",
};

const dataBr = (iso: string) => iso.split("-").reverse().join("/");

const ROTULOS: Record<NomeArquivo, string> = {
  basico: "básico",
  domicilio1: "características do domicílio 1",
  domicilio2: "características do domicílio 2",
  alfabetizacao: "alfabetização",
  demografia: "demografia",
  renda: "rendimento do responsável",
  rendaMunicipio: "rendimento do responsável",
};

export function transformar(bruto: unknown): Lote {
  const { arquivos, sidra } = esquemaEntrada.parse(bruto);

  // Linhas por bairro, conferindo que todo arquivo traz os mesmos 40 bairros.
  const porBairro = {} as Record<NomeArquivo, Map<string, Record<string, string>>>;
  for (const nome of Object.keys(arquivos) as NomeArquivo[]) {
    const chave = ARQUIVOS[nome].chave;
    porBairro[nome] = new Map(arquivos[nome].linhas.map((l) => [l[chave]!, l]));
  }
  const bairros = [...porBairro.basico.keys()].sort();
  if (bairros.length !== 40 || !bairros.every((b) => /^2203909\d{3}$/.test(b))) {
    throw new Error(`esperava os 40 bairros de Floriano, vieram ${bairros.length}`);
  }
  for (const nome of Object.keys(ARQUIVOS) as NomeArquivo[]) {
    if (nome === "rendaMunicipio") continue;
    const codigos = [...porBairro[nome].keys()].sort();
    if (JSON.stringify(codigos) !== JSON.stringify(bairros)) {
      throw new Error(`o arquivo ${nome} não traz os mesmos bairros do arquivo básico`);
    }
  }
  const linhaMunicipio = porBairro.rendaMunicipio.get(MUNICIPIO);
  if (!linhaMunicipio || porBairro.rendaMunicipio.size !== 1) {
    throw new Error("o arquivo municipal de rendimento não trouxe só Floriano");
  }

  const valores: Valor[] = [];
  const registrar = (indicador: string, territorio: string, celula: Celula, origem: string) => {
    valores.push({
      indicador_codigo: indicador,
      territorio_codigo: territorio,
      periodo: PERIODO,
      ...celula,
      observacao: [celula.observacao, origem].filter(Boolean).join("; "),
    });
  };

  // Bairros
  for (const bairro of bairros) {
    const ler = (arquivo: NomeArquivo, coluna: string) =>
      lerNumeroCsv(porBairro[arquivo].get(bairro)![coluna] ?? "", `${arquivo}/${coluna}/${bairro}`);
    const lerVarias = (arquivo: NomeArquivo, colunas: string[]) =>
      colunas.map((c) => ler(arquivo, c));
    const origem = (...nomes: NomeArquivo[]) =>
      "IBGE, agregados por bairros (" +
      nomes.map((n) => `${ROTULOS[n]}, arquivo de ${dataBr(arquivos[n].publicado_em)}`).join("; ") +
      ")";
    const domicilios = ler("domicilio1", "V00001");

    registrar("censo_populacao", bairro, ler("basico", "v0001"), origem("basico"));
    registrar("censo_domicilios", bairro, domicilios, origem("domicilio1"));
    registrar(
      "censo_moradores_por_domicilio",
      bairro,
      razao([ler("domicilio1", "V00005")], [domicilios], 1),
      origem("domicilio1"),
    );
    registrar(
      "censo_alfabetizacao_15_mais",
      bairro,
      razao(
        lerVarias("alfabetizacao", faixa(748, 760)),
        lerVarias("alfabetizacao", faixa(644, 656)),
      ),
      origem("alfabetizacao"),
    );
    registrar(
      "censo_agua_rede_geral",
      bairro,
      razao([ler("domicilio2", "V00111")], [domicilios]),
      origem("domicilio1", "domicilio2"),
    );
    registrar(
      "censo_esgoto_rede_ou_fossa_septica",
      bairro,
      razao(lerVarias("domicilio2", ["V00309", "V00310", "V00311"]), [domicilios]),
      origem("domicilio1", "domicilio2"),
    );
    registrar(
      "censo_lixo_coletado",
      bairro,
      razao(lerVarias("domicilio2", ["V00397", "V00398"]), [domicilios]),
      origem("domicilio1", "domicilio2"),
    );
    registrar(
      "censo_indice_envelhecimento",
      bairro,
      razao(
        lerVarias("demografia", ["V01040", "V01041"]),
        lerVarias("demografia", ["V01031", "V01032", "V01033"]),
      ),
      origem("demografia"),
    );
    registrar(
      "censo_razao_sexo",
      bairro,
      razao([ler("demografia", "V01007")], [ler("demografia", "V01008")]),
      origem("demografia"),
    );
    registrar(
      "censo_rendimento_medio_responsavel",
      bairro,
      ler("renda", "V06004"),
      origem("renda"),
    );
    registrar(
      "censo_rendimento_mediano_responsavel",
      bairro,
      ler("renda", "V06006"),
      origem("renda"),
    );
  }

  // Município e áreas urbana e rural (SIDRA)
  const s = Object.fromEntries(
    (Object.keys(sidra) as NomeConsulta[]).map((k) => [k, indexarSidra(sidra[k])]),
  ) as Record<NomeConsulta, Map<string, Celula>>;
  const tabela = (nome: NomeConsulta) => `IBGE, SIDRA, tabela ${CONSULTAS[nome].tabela}`;
  for (const territorio of [MUNICIPIO, URBANA, RURAL]) {
    const p = (nome: NomeConsulta, ...partes: string[]) => {
      const [variavel, ...categorias] = partes;
      return pegar(s[nome], [variavel, territorio, ...categorias.sort()].join("|"));
    };
    registrar("censo_populacao", territorio, p("populacao", "93"), tabela("populacao"));
    registrar("censo_domicilios", territorio, p("domicilios", "381"), tabela("domicilios"));
    registrar(
      "censo_moradores_por_domicilio",
      territorio,
      p("domicilios", "5930"),
      tabela("domicilios"),
    );
    registrar(
      "censo_alfabetizacao_15_mais",
      territorio,
      p("alfabetizacao", "2513", "6794", "95253", "32776"),
      tabela("alfabetizacao"),
    );
    registrar(
      "censo_agua_rede_geral",
      territorio,
      razao([p("agua", "381", "31471", "32776")], [p("agua", "381", "72053", "32776")]),
      tabela("agua"),
    );
    const total = p("esgotoLixo", "381", "73829", "46292", "10972", "32776");
    registrar(
      "censo_esgoto_rede_ou_fossa_septica",
      territorio,
      razao([p("esgotoLixo", "381", "73829", "77577", "10972", "32776")], [total]),
      tabela("esgotoLixo"),
    );
    registrar(
      "censo_lixo_coletado",
      territorio,
      razao([p("esgotoLixo", "381", "73829", "46292", "73827", "32776")], [total]),
      tabela("esgotoLixo"),
    );
    registrar(
      "censo_indice_envelhecimento",
      territorio,
      p("idade", "9175", "32776"),
      tabela("idade"),
    );
    registrar("censo_razao_sexo", territorio, p("idade", "8845", "32776"), tabela("idade"));
    registrar("censo_idade_mediana", territorio, p("idade", "10613", "32776"), tabela("idade"));
  }
  const origemRenda = `IBGE, agregados por municípios (rendimento do responsável, arquivo de ${dataBr(arquivos.rendaMunicipio.publicado_em)})`;
  for (const [indicador, coluna] of [
    ["censo_rendimento_medio_responsavel", "V06004"],
    ["censo_rendimento_mediano_responsavel", "V06006"],
  ] as const) {
    registrar(
      indicador,
      MUNICIPIO,
      lerNumeroCsv(linhaMunicipio[coluna] ?? "", `rendaMunicipio/${coluna}`),
      origemRenda,
    );
  }

  return validarLote({
    fonte: FONTE,
    territorios: [
      { codigo: MUNICIPIO, nome: "Floriano", nivel: "municipio", uf: "PI" },
      {
        codigo: URBANA,
        nome: "Floriano (área urbana)",
        nivel: "situacao",
        uf: "PI",
        pai_codigo: MUNICIPIO,
        ano_malha: ANO_MALHA,
      },
      {
        codigo: RURAL,
        nome: "Floriano (área rural)",
        nivel: "situacao",
        uf: "PI",
        pai_codigo: MUNICIPIO,
        ano_malha: ANO_MALHA,
      },
      ...bairros.map((codigo) => ({
        codigo,
        nome: porBairro.basico.get(codigo)!["NM_BAIRRO"]!,
        nivel: "bairro" as const,
        uf: "PI",
        pai_codigo: MUNICIPIO,
        ano_malha: ANO_MALHA,
      })),
    ],
    indicadores: INDICADORES,
    valores,
  });
}
