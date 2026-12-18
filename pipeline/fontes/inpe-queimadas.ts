// INPE — Programa Queimadas: focos de fogo ativo detectados pelo satélite de referência.
//
// Dados abertos em https://terrabrasilis.dpi.inpe.br/queimadas/portal/pages/secao_downloads/dados-abertos/
// Conferido em 18/12/2026:
//   - Arquivos anuais do satélite de referência, um registro por foco, com as colunas
//     id_bdq, foco_id, lat, lon, data_pas, pais, estado, municipio e bioma.
//   - Por estado (EstadosBr_sat_ref/PI, cerca de 400 KB por ano) de 2003 a 2024; o ano mais
//     recente pode existir só no arquivo do Brasil (Brasil_sat_ref; o de 2025, com 5,6 MB, saiu em
//     fevereiro de 2026). Em 2024 os dois arquivos dão o mesmo número para Floriano (350).
//   - Satélite de referência (Perguntas frequentes, item 7): AQUA, sensor MODIS, desde julho de
//     2002. Por isso a série começa em 2003, o primeiro ano inteiro com o mesmo satélite.
//   - Licença: não há licença escrita. A página de perguntas frequentes diz que os dados são
//     gratuitos para qualquer pessoa e pede citação no formato da ABNT (item 36).
// O indicador é a contagem dos focos de Floriano em cada ano completo.
import { unzipSync } from "fflate";
import { z } from "zod";

import { buscarBytes, ErroHttp } from "../http.ts";
import { periodoAnual, validarLote, type Fonte, type Indicador, type Lote } from "../lote.ts";

export const CODIGO_FONTE = "inpe_queimadas";
const MUNICIPIO = "2203909";
const ESTADO = "PIAUÍ";
const NOME_MUNICIPIO = "FLORIANO";
export const ANO_INICIAL = 2003;

const ANUAL = "https://dataserver-coids.inpe.br/queimadas/queimadas/focos/csv/anual";
export const urlDoEstado = (ano: number) =>
  `${ANUAL}/EstadosBr_sat_ref/PI/focos_br_pi_ref_${ano}.zip`;
export const urlDoBrasil = (ano: number) => `${ANUAL}/Brasil_sat_ref/focos_br_ref_${ano}.zip`;

export const COLUNAS = [
  "id_bdq",
  "foco_id",
  "lat",
  "lon",
  "data_pas",
  "pais",
  "estado",
  "municipio",
  "bioma",
] as const;

export const FONTE: Fonte = {
  codigo: CODIGO_FONTE,
  nome: "Programa Queimadas — focos de fogo ativo (BDQueimadas)",
  orgao: "Instituto Nacional de Pesquisas Espaciais (INPE)",
  url: "https://terrabrasilis.dpi.inpe.br/queimadas/portal/pages/secao_downloads/dados-abertos/",
  licenca:
    "Sem licença escrita; dados gratuitos para qualquer pessoa, conforme as perguntas frequentes do Programa Queimadas. Citação: INPE. Banco de Dados de Queimadas. Disponível em: http://www.inpe.br/queimadas/bdqueimadas.",
  periodicidade: "anual",
  descricao:
    "Focos de fogo ativo na vegetação detectados em imagens de satélite pelo Programa Queimadas do INPE. Usamos o satélite de referência, que permite comparar os anos.",
};

// ---------------------------------------------------------------------------------------------
// Extração: baixa um arquivo por ano e guarda só a contagem de Floriano.

const esquemaAno = z.object({ url: z.url(), focos: z.int().min(0) });
const esquemaEntrada = z.object({ anos: z.record(z.string().regex(/^\d{4}$/), esquemaAno) });
export type Entrada = z.infer<typeof esquemaEntrada>;

const normalizar = (texto: string) => texto.normalize("NFC").trim().toUpperCase();

/** Conta os focos de Floriano no CSV de um zip anual. Recusa arquivo com outro formato. */
export function contarFocos(zip: Uint8Array, onde: string): number {
  const csvs = Object.values(unzipSync(zip, { filter: (f) => f.name.endsWith(".csv") }));
  if (csvs.length !== 1) throw new Error(`${onde}: esperava um .csv no zip, achei ${csvs.length}`);
  const linhas = new TextDecoder("utf-8").decode(csvs[0]).split(/\r?\n/);
  const cabecalho = (linhas[0] ?? "")
    .replace(/^\uFEFF/, "")
    .split(",")
    .map((c) => c.trim());
  if (cabecalho.join(",") !== COLUNAS.join(",")) {
    throw new Error(`${onde}: colunas inesperadas (${cabecalho.join(", ")})`);
  }
  const iEstado = COLUNAS.indexOf("estado");
  const iMunicipio = COLUNAS.indexOf("municipio");
  let focos = 0;
  let doEstado = 0;
  for (const [n, linha] of linhas.slice(1).entries()) {
    if (!linha.trim()) continue;
    const campos = linha.split(",");
    if (campos.length !== COLUNAS.length) {
      throw new Error(`${onde}: linha ${n + 2} com ${campos.length} campos`);
    }
    if (normalizar(campos[iEstado]!) !== ESTADO) continue;
    doEstado++;
    if (normalizar(campos[iMunicipio]!) === NOME_MUNICIPIO) focos++;
  }
  // Um arquivo sem nenhum foco no Piauí indica arquivo errado, não um ano sem queimadas.
  if (doEstado === 0) throw new Error(`${onde}: nenhum foco no Piauí`);
  return focos;
}

type Baixar = (url: string) => Promise<Uint8Array>;

/** Baixa o arquivo; devolve null se ele não existe (404). */
async function baixarSeExistir(baixar: Baixar, url: string): Promise<Uint8Array | null> {
  try {
    return await baixar(url);
  } catch (e) {
    if (e instanceof ErroHttp && e.status === 404) return null;
    throw e;
  }
}

export async function extrair(
  baixar: Baixar = (url) => buscarBytes(url),
  hoje: Date = new Date(),
): Promise<Entrada> {
  // Só anos completos. O ano anterior ao atual pode ainda não ter sido publicado (sai no início
  // do ano); qualquer ano mais antigo que falte é erro.
  const ultimo = hoje.getFullYear() - 1;
  const anos: Entrada["anos"] = {};
  for (let ano = ANO_INICIAL; ano <= ultimo; ano++) {
    let url = urlDoEstado(ano);
    let zip = await baixarSeExistir(baixar, url);
    if (!zip) {
      url = urlDoBrasil(ano);
      zip = await baixarSeExistir(baixar, url);
    }
    if (!zip) {
      if (ano === ultimo) break;
      throw new Error(`arquivo de focos de ${ano} não encontrado no INPE`);
    }
    anos[String(ano)] = { url, focos: contarFocos(zip, url.split("/").pop()!) };
  }
  return { anos };
}

// ---------------------------------------------------------------------------------------------
// Transformação

export const INDICADOR: Omit<Indicador, "eixo" | "granularidade" | "nivel_territorial"> = {
  codigo: "inpe_focos_queimada",
  nome: "Focos de queimada",
  descricao:
    "Número de focos de fogo na vegetação detectados em Floriano durante o ano pelo satélite de referência do INPE.",
  unidade: "focos",
  formula:
    "Contagem dos registros com estado PIAUÍ e município FLORIANO no arquivo anual de focos do satélite de referência (AQUA, sensor MODIS).",
  como_ler:
    "Quanto menor, melhor. Serve para comparar os anos: a maioria das queimadas acontece na seca, de julho a outubro. Um incêndio grande pode gerar vários focos.",
  limitacoes:
    "O satélite passa uma vez por dia, no início da tarde, e não vê fogo pequeno (menos de 30 m), sob nuvens ou que dura pouco. Por isso o número é só uma parte das queimadas reais. Mostra apenas anos completos. Se o INPE trocar o satélite de referência, a série precisará de ajuste.",
  casas_decimais: 0,
  ordem: 10,
};

export function transformar(bruto: unknown): Lote {
  const { anos } = esquemaEntrada.parse(bruto);
  const lista = Object.entries(anos).sort(([a], [b]) => a.localeCompare(b));
  if (lista.length === 0) throw new Error("nenhum ano de focos na entrada");
  return validarLote({
    fonte: FONTE,
    territorios: [],
    indicadores: [
      {
        ...INDICADOR,
        eixo: "meio_ambiente",
        granularidade: "anual",
        nivel_territorial: "municipio",
      },
    ],
    valores: lista.map(([ano, { url, focos }]) => ({
      indicador_codigo: INDICADOR.codigo,
      territorio_codigo: MUNICIPIO,
      periodo: periodoAnual(ano),
      valor: focos,
      situacao: "ok",
      observacao: `Satélite de referência do INPE, arquivo ${url.split("/").pop()}.`,
    })),
  });
}
