// Anatel — acessos de banda larga fixa e de telefonia móvel por município.
//
// Dados abertos da Anatel (dados.gov.br, licença Creative Commons Atribuição), conferidos em
// 18/12/2026:
//   - acessos_banda_larga_fixa.zip (1,1 GB) e acessos_telefonia_movel.zip (3,3 GB), atualizados
//     todo mês. Lemos só os arquivos "_Colunas" (um mês por coluna, AAAA-MM) e os totais
//     nacionais, por pedidos HTTP de faixa (ver pipeline/zip-remoto.ts): cerca de 130 MB.
//   - Banda larga fixa: um arquivo por ano ou por biênio, de 2007 em diante; a ordem das colunas
//     muda entre arquivos, por isso cada coluna é achada pelo nome.
//   - Telefonia móvel: um arquivo por semestre. Usamos o do 2º semestre (que tem dezembro) de
//     2022 em diante: em agosto de 2022 a contagem de Floriano cai de cerca de 266 mil para
//     94 mil linhas, e a série anterior não é comparável.
//   - Conferência: a soma de todas as linhas de dezembro tem de bater com os totais nacionais
//     publicados pela Anatel no mesmo zip. Se não bater, a carga para.
//   - O total oficial de linhas móveis exclui chips de máquinas (M2M) e pontos de serviço; a
//     soma dos demais tipos bate com ele, e usamos a mesma definição.
// Os valores são a situação em dezembro de cada ano.
import { z } from "zod";

import {
  periodoAnual,
  validarLote,
  type Fonte,
  type Indicador,
  type Lote,
  type Valor,
} from "../lote.ts";
import { abrirZipRemoto, type ZipRemoto } from "../zip-remoto.ts";

export const CODIGO_FONTE = "anatel_acessos";
const MUNICIPIO = "2203909";
const ACESSOS = "https://www.anatel.gov.br/dadosabertos/paineis_de_dados/acessos";
export const URL_BANDA_LARGA = `${ACESSOS}/acessos_banda_larga_fixa.zip`;
export const URL_MOVEL = `${ACESSOS}/acessos_telefonia_movel.zip`;

export const ARQUIVO_BANDA_LARGA = /^Acessos_Banda_Larga_Fixa_.+_Colunas\.csv$/;
export const ARQUIVO_MOVEL = /^Acessos_Telefonia_Movel_(\d{4})_2S_Colunas\.csv$/;
export const TOTAL_BANDA_LARGA = "Acessos_Banda_Larga_Fixa_Total.csv";
export const TOTAL_MOVEL = "Acessos_Telefonia_Movel_Total.csv";
export const TOTAL_MOVEL_PRE_POS = "Acessos_Telefonia_Movel_Pre_Pos_Total.csv";
export const PRIMEIRO_ANO_MOVEL = 2022;

/** Tipos de produto da telefonia móvel. M2M e pontos de serviço ficam fora do total oficial. */
const PRODUTOS_DE_PESSOAS = new Set(["VOZ+DADOS", "DADOS", "VOZ"]);
const PRODUTOS_FORA = new Set(["M2M", "PONTO_DE_SERVICO"]);

export const FONTE: Fonte = {
  codigo: CODIGO_FONTE,
  nome: "Anatel — acessos de banda larga fixa e telefonia móvel",
  orgao: "Agência Nacional de Telecomunicações (Anatel)",
  url: "https://www.gov.br/anatel/pt-br/dados/dados-abertos",
  licenca: "Creative Commons Atribuição (dados abertos da Anatel no dados.gov.br)",
  periodicidade: "mensal (usamos dezembro de cada ano)",
  descricao:
    "Contratos de internet fixa e linhas de celular informados pelas prestadoras à Anatel, por município.",
};

// ---------------------------------------------------------------------------------------------
// Leitura dos CSV (separados por ";", com aspas só em nomes como "Santa Bárbara d'Oeste")

type Linha = (coluna: string) => string;

/** Percorre um CSV da Anatel, chamando `cada` com um leitor de colunas por nome. */
export function percorrerCsv(
  bytes: Uint8Array,
  onde: string,
  colunasExigidas: readonly string[],
  cada: (linha: Linha, cabecalho: readonly string[]) => void,
): readonly string[] {
  const texto = new TextDecoder("utf-8").decode(bytes);
  let inicio = 0;
  const proxima = (): string | null => {
    if (inicio >= texto.length) return null;
    let fim = texto.indexOf("\n", inicio);
    if (fim < 0) fim = texto.length;
    const linha = texto.slice(inicio, fim).replace(/\r$/, "");
    inicio = fim + 1;
    return linha;
  };
  const tirarAspas = (c: string) =>
    c.length >= 2 && c.startsWith('"') && c.endsWith('"') ? c.slice(1, -1) : c;
  const cabecalho = (proxima() ?? "")
    .replace(/^\uFEFF/, "")
    .split(";")
    .map(tirarAspas);
  const posicao = new Map(cabecalho.map((c, i) => [c, i]));
  const faltando = colunasExigidas.filter((c) => !posicao.has(c));
  if (faltando.length) throw new Error(`${onde}: faltam as colunas ${faltando.join(", ")}`);
  let numero = 1;
  let campos: string[] = [];
  const linha: Linha = (coluna) => {
    const i = posicao.get(coluna);
    if (i === undefined) throw new Error(`${onde}: coluna ${coluna} inexistente`);
    return tirarAspas(campos[i]!);
  };
  for (let texto_ = proxima(); texto_ !== null; texto_ = proxima()) {
    numero++;
    if (!texto_) continue;
    campos = texto_.split(";");
    if (campos.length !== cabecalho.length) {
      throw new Error(
        `${onde}: linha ${numero} com ${campos.length} campos (esperava ${cabecalho.length})`,
      );
    }
    cada(linha, cabecalho);
  }
  return cabecalho;
}

/** Número de acessos de uma célula: vazio é zero (a Anatel deixa em branco o que não existe). */
export function lerAcessos(texto: string, onde: string): number {
  if (texto === "") return 0;
  if (!/^\d+$/.test(texto)) throw new Error(`${onde}: valor "${texto}" não é um número de acessos`);
  return Number(texto);
}

/** Totais nacionais de dezembro: ano → soma da coluna de acessos. */
export function totaisDeDezembro(bytes: Uint8Array, onde: string): Record<string, number> {
  const totais: Record<string, number> = {};
  percorrerCsv(bytes, onde, ["Ano", "Mês", "Acessos"], (l) => {
    if (l("Mês") !== "12") return;
    totais[l("Ano")] = (totais[l("Ano")] ?? 0) + lerAcessos(l("Acessos"), onde);
  });
  return totais;
}

const colunasDeDezembro = (cabecalho: readonly string[]) =>
  cabecalho.filter((c) => /^\d{4}-12$/.test(c));

export type BandaLargaDoAno = {
  arquivo: string;
  total: number;
  fibra: number;
  acima_34: number;
  brasil: number;
};

/** Soma os acessos de dezembro de um arquivo de banda larga, por ano. */
export function somarBandaLarga(
  bytes: Uint8Array,
  arquivo: string,
): Record<string, BandaLargaDoAno> {
  const anos: Record<string, BandaLargaDoAno> = {};
  let dezembros: string[] = [];
  percorrerCsv(
    bytes,
    arquivo,
    ["Código IBGE Município", "Meio de Acesso", "Faixa de Velocidade"],
    (l, cabecalho) => {
      if (!dezembros.length) {
        dezembros = colunasDeDezembro(cabecalho);
        for (const c of dezembros) {
          anos[c.slice(0, 4)] = { arquivo, total: 0, fibra: 0, acima_34: 0, brasil: 0 };
        }
      }
      const deFloriano = l("Código IBGE Município") === MUNICIPIO;
      for (const c of dezembros) {
        const v = lerAcessos(l(c), arquivo);
        const ano = anos[c.slice(0, 4)]!;
        ano.brasil += v;
        if (!deFloriano) continue;
        ano.total += v;
        if (l("Meio de Acesso") === "Fibra") ano.fibra += v;
        if (l("Faixa de Velocidade") === "> 34Mbps") ano.acima_34 += v;
      }
    },
  );
  return anos;
}

export type MovelDoAno = {
  arquivo: string;
  linhas: number;
  linhas_5g: number;
  brasil_linhas: number;
  brasil_todas: number;
};

/** Soma as linhas móveis de dezembro de um arquivo do 2º semestre. */
export function somarMovel(bytes: Uint8Array, arquivo: string, ano: string): MovelDoAno | null {
  const coluna = `${ano}-12`;
  const soma: MovelDoAno = { arquivo, linhas: 0, linhas_5g: 0, brasil_linhas: 0, brasil_todas: 0 };
  let temDezembro = true;
  percorrerCsv(
    bytes,
    arquivo,
    ["Código IBGE Município", "Tipo de Produto", "Tecnologia Geração"],
    (l, cabecalho) => {
      if (!cabecalho.includes(coluna)) {
        temDezembro = false;
        return;
      }
      const produto = l("Tipo de Produto");
      if (!PRODUTOS_DE_PESSOAS.has(produto) && !PRODUTOS_FORA.has(produto)) {
        throw new Error(`${arquivo}: tipo de produto desconhecido "${produto}"`);
      }
      const v = lerAcessos(l(coluna), arquivo);
      soma.brasil_todas += v;
      if (!PRODUTOS_DE_PESSOAS.has(produto)) return;
      soma.brasil_linhas += v;
      if (l("Código IBGE Município") !== MUNICIPIO) return;
      soma.linhas += v;
      if (l("Tecnologia Geração") === "5G") soma.linhas_5g += v;
    },
  );
  return temDezembro ? soma : null;
}

// ---------------------------------------------------------------------------------------------
// Extração

const esquemaBandaLarga = z.object({
  arquivo: z.string(),
  total: z.int().min(0),
  fibra: z.int().min(0),
  acima_34: z.int().min(0),
  brasil: z.int().min(0),
  brasil_oficial: z.int().min(0).nullable(),
});
const esquemaMovel = z.object({
  arquivo: z.string(),
  linhas: z.int().min(0),
  linhas_5g: z.int().min(0),
  brasil_linhas: z.int().min(0),
  brasil_linhas_oficial: z.int().min(0).nullable(),
  brasil_todas: z.int().min(0),
  brasil_todas_oficial: z.int().min(0).nullable(),
});
const ano = z.string().regex(/^\d{4}$/);
const esquemaEntrada = z.object({
  banda_larga: z.record(ano, esquemaBandaLarga),
  movel: z.record(ano, esquemaMovel),
});
export type Entrada = z.infer<typeof esquemaEntrada>;

type Abrir = (url: string) => Promise<ZipRemoto>;

export async function extrair(abrir: Abrir = (url) => abrirZipRemoto(url)): Promise<Entrada> {
  const entrada: Entrada = { banda_larga: {}, movel: {} };

  const bandaLarga = await abrir(URL_BANDA_LARGA);
  const totalBandaLarga = totaisDeDezembro(
    await bandaLarga.ler(TOTAL_BANDA_LARGA),
    TOTAL_BANDA_LARGA,
  );
  const arquivosBandaLarga = bandaLarga.entradas
    .map((e) => e.nome)
    .filter((n) => ARQUIVO_BANDA_LARGA.test(n));
  if (!arquivosBandaLarga.length) throw new Error("nenhum arquivo de banda larga no zip da Anatel");
  // Um arquivo por vez: o maior tem cerca de 170 MB descomprimido.
  for (const arquivo of arquivosBandaLarga) {
    for (const [a, soma] of Object.entries(
      somarBandaLarga(await bandaLarga.ler(arquivo), arquivo),
    )) {
      if (entrada.banda_larga[a])
        throw new Error(`dezembro de ${a} em dois arquivos de banda larga`);
      entrada.banda_larga[a] = { ...soma, brasil_oficial: totalBandaLarga[a] ?? null };
    }
  }

  const movel = await abrir(URL_MOVEL);
  const totalLinhas = totaisDeDezembro(await movel.ler(TOTAL_MOVEL), TOTAL_MOVEL);
  const totalTodas = totaisDeDezembro(await movel.ler(TOTAL_MOVEL_PRE_POS), TOTAL_MOVEL_PRE_POS);
  for (const { nome } of movel.entradas) {
    const a = ARQUIVO_MOVEL.exec(nome)?.[1];
    if (!a || Number(a) < PRIMEIRO_ANO_MOVEL) continue;
    const soma = somarMovel(await movel.ler(nome), nome, a);
    if (!soma) continue; // semestre em curso, ainda sem dezembro
    entrada.movel[a] = {
      ...soma,
      brasil_linhas_oficial: totalLinhas[a] ?? null,
      brasil_todas_oficial: totalTodas[a] ?? null,
    };
  }
  return entrada;
}

// ---------------------------------------------------------------------------------------------
// Transformação

type Definicao = Omit<Indicador, "eixo" | "granularidade" | "nivel_territorial">;

const LIMITE_BANDA_LARGA =
  "Conta contratos (acessos), não casas: um mesmo endereço com dois contratos conta duas vezes. Depende do que as prestadoras informam à Anatel, que podem corrigir os dados depois. Situação em dezembro de cada ano.";
const LIMITE_MOVEL =
  "Conta chips ativos de voz e dados, sem os de máquinas (M2M) e pontos de serviço, como o total oficial da Anatel. Uma pessoa pode ter mais de uma linha. A série começa em 2022: em agosto daquele ano a contagem de Floriano caiu de cerca de 266 mil para 94 mil linhas, e os números anteriores não são comparáveis. Situação em dezembro de cada ano.";

export const INDICADORES: Definicao[] = [
  {
    codigo: "anatel_banda_larga_acessos",
    nome: "Acessos de internet fixa (banda larga)",
    descricao: "Número de contratos de internet fixa (banda larga) ativos em Floriano em dezembro.",
    unidade: "acessos",
    formula:
      "Soma da coluna de dezembro de todas as linhas com Código IBGE Município 2203909 nos arquivos de acessos de banda larga fixa da Anatel.",
    como_ler:
      "Quanto maior, mais casas e empresas com internet fixa. Mostra a expansão da rede ao longo dos anos.",
    limitacoes: LIMITE_BANDA_LARGA,
    casas_decimais: 0,
    ordem: 10,
  },
  {
    codigo: "anatel_banda_larga_fibra",
    nome: "Internet fixa por fibra óptica",
    descricao: "Parte dos contratos de internet fixa que chegam ao cliente por fibra óptica.",
    unidade: "%",
    formula:
      '(acessos com Meio de Acesso "Fibra" ÷ total de acessos de banda larga fixa) × 100, em dezembro.',
    como_ler:
      "Quanto maior, melhor: a fibra é a tecnologia mais rápida e estável para internet fixa.",
    limitacoes: LIMITE_BANDA_LARGA,
    casas_decimais: 1,
    ordem: 20,
  },
  {
    codigo: "anatel_banda_larga_alta_velocidade",
    nome: "Internet fixa acima de 34 Mbps",
    descricao:
      "Parte dos contratos de internet fixa com velocidade contratada acima de 34 megabits por segundo.",
    unidade: "%",
    formula:
      '(acessos na Faixa de Velocidade "> 34Mbps" ÷ total de acessos de banda larga fixa) × 100, em dezembro.',
    como_ler:
      "Quanto maior, mais contratos com velocidade suficiente para vídeo, aulas e trabalho pela internet.",
    limitacoes: `${LIMITE_BANDA_LARGA} É a velocidade contratada, não a medida na prática.`,
    casas_decimais: 1,
    ordem: 30,
  },
  {
    codigo: "anatel_celular_linhas",
    nome: "Linhas de celular ativas",
    descricao: "Número de chips de celular ativos (voz e dados) atribuídos a Floriano em dezembro.",
    unidade: "linhas",
    formula:
      "Soma da coluna de dezembro das linhas com Código IBGE Município 2203909 e Tipo de Produto VOZ+DADOS, DADOS ou VOZ.",
    como_ler:
      "Mostra o uso do celular no município. Pode passar do número de moradores, porque há quem tenha mais de uma linha.",
    limitacoes: LIMITE_MOVEL,
    casas_decimais: 0,
    ordem: 100,
  },
  {
    codigo: "anatel_celular_5g",
    nome: "Linhas de celular em 5G",
    descricao: "Parte das linhas de celular ativas que usam a tecnologia 5G.",
    unidade: "%",
    formula: '(linhas com Tecnologia Geração "5G" ÷ linhas de celular ativas) × 100, em dezembro.',
    como_ler:
      "Mostra a chegada do 5G. Zero quer dizer que nenhuma linha de Floriano usava 5G naquele ano.",
    limitacoes: `${LIMITE_MOVEL} Depende também de o aparelho e o plano serem 5G.`,
    casas_decimais: 1,
    ordem: 110,
  },
];

const percentual = (
  parte: number,
  todo: number,
): Pick<Valor, "valor" | "situacao" | "observacao"> =>
  todo > 0
    ? { valor: Number(((parte / todo) * 100).toFixed(2)), situacao: "ok", observacao: null }
    : { valor: null, situacao: "indisponivel", observacao: "Sem acessos no município." };

function conferir(nome: string, calculado: number, oficial: number | null) {
  if (oficial === null) throw new Error(`${nome}: o total nacional da Anatel não tem esse mês`);
  if (calculado !== oficial) {
    throw new Error(
      `${nome}: a soma das linhas (${calculado}) não confere com o total da Anatel (${oficial})`,
    );
  }
}

export function transformar(bruto: unknown): Lote {
  const entrada = esquemaEntrada.parse(bruto);
  const valores: Valor[] = [];
  const valor = (
    codigo: string,
    ano: string,
    arquivo: string,
    v: Pick<Valor, "valor" | "situacao" | "observacao">,
  ) =>
    valores.push({
      indicador_codigo: codigo,
      territorio_codigo: MUNICIPIO,
      periodo: periodoAnual(ano),
      ...v,
      observacao: [v.observacao, `Dezembro de ${ano}; Anatel, arquivo ${arquivo}.`]
        .filter(Boolean)
        .join(" "),
    });

  const anosBandaLarga = Object.keys(entrada.banda_larga).sort();
  if (!anosBandaLarga.length) throw new Error("nenhum dezembro de banda larga na entrada");
  for (const ano of anosBandaLarga) {
    const b = entrada.banda_larga[ano]!;
    conferir(`banda larga, dezembro de ${ano}`, b.brasil, b.brasil_oficial);
    valor("anatel_banda_larga_acessos", ano, b.arquivo, {
      valor: b.total,
      situacao: "ok",
      observacao: null,
    });
    valor("anatel_banda_larga_fibra", ano, b.arquivo, percentual(b.fibra, b.total));
    valor("anatel_banda_larga_alta_velocidade", ano, b.arquivo, percentual(b.acima_34, b.total));
  }
  const anosMovel = Object.keys(entrada.movel).sort();
  if (!anosMovel.length) throw new Error("nenhum dezembro de telefonia móvel na entrada");
  for (const ano of anosMovel) {
    const m = entrada.movel[ano]!;
    conferir(`telefonia móvel, dezembro de ${ano}`, m.brasil_linhas, m.brasil_linhas_oficial);
    conferir(`telefonia móvel com M2M, dezembro de ${ano}`, m.brasil_todas, m.brasil_todas_oficial);
    valor("anatel_celular_linhas", ano, m.arquivo, {
      valor: m.linhas,
      situacao: "ok",
      observacao: null,
    });
    valor("anatel_celular_5g", ano, m.arquivo, percentual(m.linhas_5g, m.linhas));
  }

  return validarLote({
    fonte: FONTE,
    territorios: [],
    indicadores: INDICADORES.map((i) => ({
      ...i,
      eixo: "conectividade",
      granularidade: "anual",
      nivel_territorial: "municipio",
    })),
    valores,
  });
}
