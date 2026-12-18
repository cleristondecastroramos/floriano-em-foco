// SINISA — Sistema Nacional de Informações em Saneamento Básico (Ministério das Cidades).
//
// Resultados publicados em https://www.gov.br/cidades/pt-br/acesso-a-informacao/acoes-e-programas/saneamento/sinisa/resultados-sinisa
// Conferido em 17/12/2026:
//   - Água e esgoto: Floriano (prestadora AGESPISA) está nas planilhas de referência 2023, mas não
//     nas de referência 2024. Usamos 2023, aba por aba das planilhas "Indicadores_Base Municipal".
//   - Resíduos sólidos: Floriano está na planilha de referência 2024 (a de 2023 só sai em .rar).
//   - As planilhas não trazem licença própria; o portal gov.br publica o conteúdo sob Creative
//     Commons BY-ND 3.0. Por isso os valores são copiados sem nenhuma transformação.
// Cada indicador é localizado pelo código (IAG, IES, IRS) na linha de códigos da planilha, e não
// pela posição da coluna, que muda de um ano para outro.
import { unzipSync } from "fflate";
import { z } from "zod";

import { buscarBytes } from "../http.ts";
import {
  periodoAnual,
  validarLote,
  type Fonte,
  type Indicador,
  type Lote,
  type Valor,
} from "../lote.ts";
import { abrirXlsx, type Linha } from "../xlsx.ts";

export const CODIGO_FONTE = "sinisa";
const MUNICIPIO = "2203909";
const RESULTADOS =
  "https://www.gov.br/cidades/pt-br/acesso-a-informacao/acoes-e-programas/saneamento/sinisa";

/** Planilhas usadas: zip, arquivo dentro do zip, ano de referência e abas com os códigos. */
export const ARQUIVOS = {
  agua: {
    ano: 2023,
    url: `${RESULTADOS}/arquivos/SINISA_Resultados_Ref2023.zip`,
    arquivo: "SINISA_AGUA_Indicadores_Base Municipal_2023.xlsx",
    abas: {
      Atendimento: ["IAG0001", "IAG0002"],
      "Estruturais e Operacionais": ["IAG2006", "IAG2013"],
    },
  },
  esgoto: {
    ano: 2023,
    url: `${RESULTADOS}/resultados-sinisa/SINISA_ESGOTO_Planilhas_2023_v2.zip`,
    arquivo: "SINISA_ESGOTO_Indicadores_Base Municipal_2023_V2.xlsx",
    abas: {
      Atendimento: ["IES0001", "IES0004", "IES0007"],
      "Estruturais e Operacionais": ["IES2004"],
    },
  },
  residuos: {
    ano: 2024,
    url: `${RESULTADOS}/resultados-sinisa/SINISA_RESIDUOS_planilhas_2024.zip`,
    arquivo: "SINISA_RESIDUOS_Indicadores_2024.xlsx",
    abas: {
      Planilha_Indicadores_municipais: ["IRS0001", "IRS0003", "IRS0005", "IRS1004", "IRS3002"],
    },
  },
} as const;

type NomeArquivo = keyof typeof ARQUIVOS;

const LICENCA =
  "Creative Commons BY-ND 3.0 (licença do portal gov.br; as planilhas não indicam licença própria). Valores reproduzidos sem transformação.";

export const FONTE: Fonte = {
  codigo: CODIGO_FONTE,
  nome: "Sistema Nacional de Informações em Saneamento Básico (SINISA)",
  orgao: "Ministério das Cidades",
  url: `${RESULTADOS}/resultados-sinisa`,
  licenca: LICENCA,
  periodicidade: "anual",
  descricao:
    "Indicadores de abastecimento de água, esgotamento sanitário e manejo de resíduos sólidos, calculados pelo Ministério das Cidades com dados informados pelos prestadores e pela prefeitura.",
};

// ---------------------------------------------------------------------------------------------
// Extração: só a linha de códigos e a linha de Floriano de cada aba, para a fixture ser pequena.

const esquemaAba = z.object({
  codigos: z.record(z.string(), z.string()),
  floriano: z.record(z.string(), z.string()),
});
const esquemaArquivo = z.object({
  url: z.url(),
  arquivo: z.string(),
  abas: z.record(z.string(), esquemaAba),
});
const esquemaEntrada = z.object({
  agua: esquemaArquivo,
  esgoto: esquemaArquivo,
  residuos: esquemaArquivo,
});
export type Entrada = z.infer<typeof esquemaEntrada>;

const CODIGO_INDICADOR = /^(IAG|IES|IRS)\d{4}$/;

/** Acha a linha de códigos dos indicadores e a única linha de Floriano de uma aba. */
export function linhasDaAba(linhas: Linha[], onde: string): z.infer<typeof esquemaAba> {
  const codigos = linhas.find((l) =>
    Object.values(l.celulas).some((v) => CODIGO_INDICADOR.test(v.trim())),
  );
  if (!codigos) throw new Error(`${onde}: linha de códigos dos indicadores não encontrada`);
  const floriano = linhas.filter((l) =>
    Object.values(l.celulas).some((v) => v.trim() === MUNICIPIO),
  );
  if (floriano.length !== 1) {
    throw new Error(
      `${onde}: esperava uma linha de Floriano (${MUNICIPIO}), achei ${floriano.length}`,
    );
  }
  return { codigos: codigos.celulas, floriano: floriano[0]!.celulas };
}

export async function extrair(
  baixar: (url: string) => Promise<Uint8Array> = (url) => buscarBytes(url),
): Promise<Entrada> {
  const entrada = {} as Entrada;
  // Um zip por vez, para não guardar os três (cerca de 50 MB) na memória.
  for (const nome of Object.keys(ARQUIVOS) as NomeArquivo[]) {
    const { url, arquivo, abas } = ARQUIVOS[nome];
    const zip = await baixar(url);
    const dentro = unzipSync(zip, { filter: (f) => f.name.split("/").pop() === arquivo });
    const bytes = Object.values(dentro);
    if (bytes.length !== 1)
      throw new Error(`esperava ${arquivo} no zip ${url}, achei ${bytes.length}`);
    const pasta = abrirXlsx(bytes[0]!);
    entrada[nome] = {
      url,
      arquivo,
      abas: Object.fromEntries(
        Object.keys(abas).map((aba) => [
          aba,
          linhasDaAba(pasta.lerPlanilha(aba), `${arquivo}, aba ${aba}`),
        ]),
      ),
    };
  }
  return entrada;
}

// ---------------------------------------------------------------------------------------------
// Indicadores

type Definicao = Omit<Indicador, "eixo" | "granularidade" | "nivel_territorial" | "formula"> & {
  arquivo: NomeArquivo;
  sigla: string;
  formula: string;
};

const LIMITE_PRESTADOR =
  "Calculado pelo Ministério das Cidades com dados informados pela prestadora (AGESPISA). Floriano não aparece no SINISA de 2024 para água e esgoto, por isso o número mais recente é de 2023.";
const LIMITE_RESIDUOS =
  "Calculado pelo Ministério das Cidades com dados informados pela prefeitura.";

export const INDICADORES: Definicao[] = [
  {
    arquivo: "agua",
    sigla: "IAG0001",
    codigo: "sinisa_agua_populacao_atendida",
    nome: "População atendida com rede de água",
    descricao: "Parte da população total que mora em local atendido pela rede pública de água.",
    unidade: "%",
    formula:
      "[(GTA0001 + GTA0002) / DFE0001] × 100: população urbana e rural atendida ÷ população total.",
    como_ler:
      "Quanto maior, mais gente recebe água tratada pela rede. Quem não é atendido usa poço, cisterna ou carro-pipa.",
    limitacoes: LIMITE_PRESTADOR,
    casas_decimais: 1,
    ordem: 10,
  },
  {
    arquivo: "agua",
    sigla: "IAG0002",
    codigo: "sinisa_agua_populacao_urbana_atendida",
    nome: "População urbana atendida com rede de água",
    descricao:
      "Parte da população da área urbana que mora em local atendido pela rede pública de água.",
    unidade: "%",
    formula: "(GTA0001 / DFE0002) × 100: população urbana atendida ÷ população urbana.",
    como_ler: "Mostra o atendimento na cidade. A área rural costuma depender de soluções próprias.",
    limitacoes: LIMITE_PRESTADOR,
    casas_decimais: 1,
    ordem: 20,
  },
  {
    arquivo: "agua",
    sigla: "IAG2013",
    codigo: "sinisa_agua_perdas",
    nome: "Perdas de água na distribuição",
    descricao:
      "Parte da água que entra na rede e não chega ao consumidor, por vazamentos, ligações irregulares ou falhas de medição.",
    unidade: "%",
    formula:
      "[(GTA1001 + GTA1009 − GTA1207 − GTA1211 − GTA1203) / (GTA1001 + GTA1009)] × 100: água produzida e importada menos a consumida e a de serviço, sobre a produzida e importada.",
    como_ler:
      "Quanto menor, melhor. Perda alta significa água tratada desperdiçada antes de chegar às casas.",
    limitacoes: `${LIMITE_PRESTADOR} Depende da medição dos volumes pela prestadora.`,
    casas_decimais: 1,
    ordem: 30,
  },
  {
    arquivo: "agua",
    sigla: "IAG2006",
    codigo: "sinisa_agua_consumo_per_capita",
    nome: "Consumo de água por pessoa",
    descricao: "Média de litros de água consumidos por dia por pessoa atendida pela rede.",
    unidade: "litros por pessoa por dia",
    formula:
      "{[(GTA1211 + GTA1207) / 365] / [(GTA0001 + GTA0002 + GTA0001_A + GTA0002_A) / 2]} × 1.000.000: volume consumido por dia ÷ média da população atendida no ano e no anterior.",
    como_ler:
      "Ajuda a ver se o abastecimento é suficiente. Valores muito baixos podem indicar falta de água.",
    limitacoes: `${LIMITE_PRESTADOR} Inclui o consumo de comércios e órgãos públicos ligados à rede.`,
    casas_decimais: 1,
    ordem: 40,
  },
  {
    arquivo: "esgoto",
    sigla: "IES0001",
    codigo: "sinisa_esgoto_populacao_atendida",
    nome: "População atendida com rede de esgoto",
    descricao:
      "Parte da população total que mora em local atendido pela rede pública de coleta de esgoto.",
    unidade: "%",
    formula:
      "[(GTE0001 + GTE0002) / DFE0001] × 100: população urbana e rural atendida ÷ população total.",
    como_ler: "Quanto maior, melhor. Quem não tem rede usa fossa ou despeja o esgoto a céu aberto.",
    limitacoes: LIMITE_PRESTADOR,
    casas_decimais: 1,
    ordem: 100,
  },
  {
    arquivo: "esgoto",
    sigla: "IES0004",
    codigo: "sinisa_esgoto_domicilios_rede",
    nome: "Domicílios ligados à rede de esgoto",
    descricao: "Parte dos domicílios do município ligados à rede pública de coleta de esgoto.",
    unidade: "%",
    formula:
      "[(GTE0008 + GTE0018 + GTE0012 + GTE0020) / OGM4006] × 100: domicílios atendidos ÷ domicílios existentes.",
    como_ler: "Conta casas, não pessoas. Pode ser diferente do atendimento da população.",
    limitacoes: LIMITE_PRESTADOR,
    casas_decimais: 1,
    ordem: 110,
  },
  {
    arquivo: "esgoto",
    sigla: "IES0007",
    codigo: "sinisa_esgoto_domicilios_tratamento",
    nome: "Domicílios com esgoto coletado e tratado",
    descricao: "Parte dos domicílios cujo esgoto é coletado pela rede e passa por tratamento.",
    unidade: "%",
    formula:
      "[(GTE0009 + GTE0019 + GTE0013 + GTE0021) / OGM4006] × 100: domicílios com coleta e tratamento ÷ domicílios existentes.",
    como_ler: "É a medida mais completa de esgotamento sanitário adequado: coletar e tratar.",
    limitacoes: LIMITE_PRESTADOR,
    casas_decimais: 1,
    ordem: 120,
  },
  {
    arquivo: "esgoto",
    sigla: "IES2004",
    codigo: "sinisa_esgoto_tratado_coletado",
    nome: "Esgoto coletado que é tratado",
    descricao: "Parte do volume de esgoto coletado pela rede que passa por tratamento.",
    unidade: "%",
    formula:
      "[(GTE1014 + GTE1015 + GTE1013) / (GTE1002 + GTE1009)] × 100: volume tratado ÷ volume coletado.",
    como_ler: "Mostra se o que é coletado é tratado. Não diz quanto da cidade tem coleta.",
    limitacoes: `${LIMITE_PRESTADOR} Depende da medição dos volumes pela prestadora.`,
    casas_decimais: 1,
    ordem: 130,
  },
  {
    arquivo: "residuos",
    sigla: "IRS0001",
    codigo: "sinisa_residuos_coleta_populacao",
    nome: "População com coleta de lixo",
    descricao: "Parte da população total atendida pela coleta de resíduos sólidos domiciliares.",
    unidade: "%",
    formula: "Indicador IRS0001 do SINISA, publicado sem transformação.",
    como_ler: "Quanto maior, melhor. Lixo sem coleta costuma ser queimado ou jogado em terrenos.",
    limitacoes: LIMITE_RESIDUOS,
    casas_decimais: 1,
    ordem: 200,
  },
  {
    arquivo: "residuos",
    sigla: "IRS0003",
    codigo: "sinisa_residuos_coleta_rural",
    nome: "População rural com coleta de lixo",
    descricao:
      "Parte da população da área rural atendida pela coleta de resíduos sólidos domiciliares.",
    unidade: "%",
    formula: "Indicador IRS0003 do SINISA, publicado sem transformação.",
    como_ler: "Mostra se a coleta chega ao campo.",
    limitacoes: LIMITE_RESIDUOS,
    casas_decimais: 1,
    ordem: 210,
  },
  {
    arquivo: "residuos",
    sigla: "IRS0005",
    codigo: "sinisa_residuos_coleta_seletiva",
    nome: "População com coleta seletiva",
    descricao: "Parte da população total atendida pela coleta seletiva de recicláveis.",
    unidade: "%",
    formula: "Indicador IRS0005 do SINISA, publicado sem transformação.",
    como_ler:
      "Coleta seletiva separa recicláveis do lixo comum. Zero quer dizer que não há o serviço.",
    limitacoes: LIMITE_RESIDUOS,
    casas_decimais: 1,
    ordem: 220,
  },
  {
    arquivo: "residuos",
    sigla: "IRS1004",
    codigo: "sinisa_residuos_massa_per_capita",
    nome: "Lixo coletado por pessoa",
    descricao: "Média de quilos de resíduos sólidos urbanos coletados por habitante por dia.",
    unidade: "kg por pessoa por dia",
    formula: "Indicador IRS1004 do SINISA, publicado sem transformação.",
    como_ler: "Ajuda a dimensionar a coleta. Inclui o lixo das casas e o da limpeza das ruas.",
    limitacoes: `${LIMITE_RESIDUOS} Muitas prefeituras não pesam o lixo e informam estimativas.`,
    casas_decimais: 2,
    ordem: 230,
  },
  {
    arquivo: "residuos",
    sigla: "IRS3002",
    codigo: "sinisa_residuos_disposicao_inadequada",
    nome: "Lixo com destino inadequado",
    descricao:
      "Parte dos resíduos sólidos urbanos levada a lixões ou aterros controlados, que não protegem o solo e a água.",
    unidade: "%",
    formula: "Indicador IRS3002 do SINISA, publicado sem transformação.",
    como_ler: "Quanto menor, melhor. O destino adequado é o aterro sanitário ou a reciclagem.",
    limitacoes: LIMITE_RESIDUOS,
    casas_decimais: 1,
    ordem: 240,
  },
];

// ---------------------------------------------------------------------------------------------
// Transformação

/** Converte uma célula da planilha. "Não Calc." e vazio viram indisponível, nunca zero. */
export function lerCelula(
  texto: string | undefined,
): Pick<Valor, "valor" | "situacao" | "observacao"> {
  const limpo = (texto ?? "").trim();
  if (/^-?\d+(\.\d+)?(E-?\d+)?$/i.test(limpo)) {
    // O .xlsx guarda números em binário (ex.: 159.55000000000001); a planilha mostra 2 casas.
    return { valor: Number(Number(limpo).toFixed(2)), situacao: "ok", observacao: null };
  }
  return {
    valor: null,
    situacao: "indisponivel",
    observacao: limpo ? `SINISA: "${limpo}"` : "SINISA: campo em branco",
  };
}

export function transformar(bruto: unknown): Lote {
  const entrada = esquemaEntrada.parse(bruto);
  const valores: Valor[] = [];
  for (const def of INDICADORES) {
    const { ano, abas } = ARQUIVOS[def.arquivo];
    const aba = Object.entries(abas).find(([, siglas]) =>
      (siglas as readonly string[]).includes(def.sigla),
    )?.[0];
    const dados = aba ? entrada[def.arquivo].abas[aba] : undefined;
    if (!aba || !dados) throw new Error(`aba de ${def.sigla} ausente na entrada`);
    const colunas = Object.entries(dados.codigos).filter(([, v]) => v.trim() === def.sigla);
    if (colunas.length !== 1) {
      throw new Error(`${def.sigla}: esperava uma coluna na aba ${aba}, achei ${colunas.length}`);
    }
    const celula = lerCelula(dados.floriano[colunas[0]![0]]);
    valores.push({
      indicador_codigo: def.codigo,
      territorio_codigo: MUNICIPIO,
      periodo: periodoAnual(ano),
      ...celula,
      observacao: [
        celula.observacao,
        `${def.sigla}, SINISA ano de referência ${ano} (Ministério das Cidades), CC BY-ND 3.0.`,
      ]
        .filter(Boolean)
        .join(" "),
    });
  }

  return validarLote({
    fonte: FONTE,
    territorios: [],
    indicadores: INDICADORES.map(({ arquivo: _a, sigla: _s, ...resto }) => ({
      ...resto,
      eixo: "saneamento",
      granularidade: "anual",
      nivel_territorial: "municipio",
    })),
    valores,
  });
}
