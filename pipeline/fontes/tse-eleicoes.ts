// TSE — eleitores aptos e abstenção em Floriano, no 1º turno de cada eleição.
//
// Dados abertos do Tribunal Superior Eleitoral (dadosabertos.tse.jus.br, licença Creative
// Commons Atribuição), conferidos em 18/12/2026 no leiame.pdf que acompanha cada arquivo:
//   - "Detalhe da apuração por município e zona": um zip por eleição, de 1994 em diante,
//     com um CSV por UF (detalhe_votacao_munzona_<ANO>_PI.csv). Lemos só o do Piauí, por
//     pedidos HTTP de faixa (cerca de 25 KB por eleição).
//   - CSV em Latin 1, separado por ";", campos de texto entre aspas. -1 (#NULO) e -3 (#NE)
//     marcam informação em branco ou não registrada: aqui a carga para.
//   - Uma linha por município, zona, cargo e turno, com QT_APTOS (eleitores aptos),
//     QT_COMPARECIMENTO e QT_ABSTENCOES ("aptos que não compareceram").
//   - Floriano tem o código TSE 10774 e, em vários anos, duas zonas (9 e 61): somamos as zonas.
//   - Usamos só eleições ordinárias (CD_TIPO_ELEICAO 2), o 1º turno e o voto no próprio
//     município (ST_VOTO_EM_TRANSITO = N). Cargo de referência: prefeito (código 11) nas
//     eleições municipais e governador (código 3) nas gerais; o comparecimento quase não muda
//     entre os cargos de um mesmo turno.
// Nada sobre candidatos ou partidos é lido nem gravado.
import { z } from "zod";

import { ErroHttp } from "../http.ts";
import {
  periodoAnual,
  validarLote,
  type Fonte,
  type Indicador,
  type Lote,
  type Valor,
} from "../lote.ts";
import { abrirZipRemoto, type ZipRemoto } from "../zip-remoto.ts";

export const CODIGO_FONTE = "tse_eleicoes";
const MUNICIPIO = "2203909";
export const MUNICIPIO_TSE = "10774";
export const PRIMEIRO_ANO = 1994;

export const urlDoAno = (ano: number) =>
  `https://cdn.tse.jus.br/estatistica/sead/odsele/detalhe_votacao_munzona/detalhe_votacao_munzona_${ano}.zip`;
export const arquivoDoPiaui = (ano: number) => `detalhe_votacao_munzona_${ano}_PI.csv`;

const CARGOS = { "11": "municipal", "3": "geral" } as const;

export const FONTE: Fonte = {
  codigo: CODIGO_FONTE,
  nome: "TSE — detalhe da apuração por município e zona",
  orgao: "Tribunal Superior Eleitoral (TSE)",
  url: "https://dadosabertos.tse.jus.br/dataset/?tags=Resultados",
  licenca: "Creative Commons Atribuição (Portal de Dados Abertos do TSE)",
  periodicidade: "a cada eleição (de 2 em 2 anos)",
  descricao:
    "Eleitores aptos, comparecimento e abstenções por município e zona eleitoral, em cada turno.",
};

// ---------------------------------------------------------------------------------------------
// Leitura do CSV

/** Divide uma linha do CSV do TSE: ";" separa campos, e o texto entre aspas pode conter ";". */
export function dividirLinha(linha: string): string[] {
  const campos: string[] = [];
  let atual = "";
  let entreAspas = false;
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i]!;
    if (c === '"') {
      if (entreAspas && linha[i + 1] === '"') {
        atual += '"';
        i++;
      } else {
        entreAspas = !entreAspas;
      }
    } else if (c === ";" && !entreAspas) {
      campos.push(atual);
      atual = "";
    } else {
      atual += c;
    }
  }
  campos.push(atual);
  return campos;
}

const COLUNAS = [
  "ANO_ELEICAO",
  "CD_TIPO_ELEICAO",
  "NR_TURNO",
  "DT_ELEICAO",
  "CD_MUNICIPIO",
  "NM_MUNICIPIO",
  "NR_ZONA",
  "CD_CARGO",
  "ST_VOTO_EM_TRANSITO",
  "QT_APTOS",
  "QT_COMPARECIMENTO",
  "QT_ABSTENCOES",
] as const;

export type Zona = { zona: string; aptos: number; comparecimento: number; abstencoes: number };
export type Eleicao = {
  arquivo: string;
  tipo: "municipal" | "geral";
  data: string;
  zonas: Zona[];
};

function quantidade(texto: string, onde: string): number {
  if (!/^\d+$/.test(texto))
    throw new Error(`${onde}: quantidade "${texto}" inválida (o TSE usa -1 e -3 para sem dado)`);
  return Number(texto);
}

/** Lê o 1º turno de Floriano no CSV do Piauí; devolve null se a eleição ainda não está no arquivo. */
export function lerEleicao(bytes: Uint8Array, arquivo: string, ano: number): Eleicao | null {
  const linhas = new TextDecoder("latin1").decode(bytes).split(/\r?\n/);
  const cabecalho = dividirLinha(linhas[0] ?? "");
  const posicao = new Map(cabecalho.map((c, i) => [c, i]));
  const faltando = COLUNAS.filter((c) => !posicao.has(c));
  if (faltando.length) throw new Error(`${arquivo}: faltam as colunas ${faltando.join(", ")}`);
  let eleicao: Eleicao | null = null;
  for (let n = 1; n < linhas.length; n++) {
    if (!linhas[n]) continue;
    const campos = dividirLinha(linhas[n]!);
    if (campos.length !== cabecalho.length) {
      throw new Error(
        `${arquivo}: linha ${n + 1} com ${campos.length} campos (esperava ${cabecalho.length})`,
      );
    }
    const c = (nome: (typeof COLUNAS)[number]) => campos[posicao.get(nome)!]!;
    if (c("CD_MUNICIPIO") !== MUNICIPIO_TSE) continue;
    if (c("NM_MUNICIPIO") !== "FLORIANO")
      throw new Error(`${arquivo}: código ${MUNICIPIO_TSE} não é Floriano`);
    const tipo = CARGOS[c("CD_CARGO") as keyof typeof CARGOS];
    if (
      c("CD_TIPO_ELEICAO") !== "2" ||
      c("NR_TURNO") !== "1" ||
      c("ST_VOTO_EM_TRANSITO") !== "N" ||
      !tipo
    ) {
      continue;
    }
    if (c("ANO_ELEICAO") !== String(ano))
      throw new Error(`${arquivo}: linha ${n + 1} é de ${c("ANO_ELEICAO")}`);
    eleicao ??= { arquivo, tipo, data: c("DT_ELEICAO"), zonas: [] };
    if (eleicao.tipo !== tipo)
      throw new Error(`${arquivo}: prefeito e governador no mesmo arquivo`);
    if (eleicao.zonas.some((z) => z.zona === c("NR_ZONA"))) {
      throw new Error(`${arquivo}: zona ${c("NR_ZONA")} repetida no 1º turno`);
    }
    const onde = `${arquivo}, linha ${n + 1}`;
    eleicao.zonas.push({
      zona: c("NR_ZONA"),
      aptos: quantidade(c("QT_APTOS"), onde),
      comparecimento: quantidade(c("QT_COMPARECIMENTO"), onde),
      abstencoes: quantidade(c("QT_ABSTENCOES"), onde),
    });
  }
  return eleicao;
}

// ---------------------------------------------------------------------------------------------
// Extração

const esquemaEntrada = z.record(
  z.string().regex(/^\d{4}$/),
  z.object({
    arquivo: z.string(),
    tipo: z.enum(["municipal", "geral"]),
    data: z.string().regex(/^\d{2}\/\d{2}\/\d{4}$/),
    zonas: z
      .array(
        z.object({
          zona: z.string(),
          aptos: z.int().min(0),
          comparecimento: z.int().min(0),
          abstencoes: z.int().min(0),
        }),
      )
      .min(1),
  }),
);
export type Entrada = z.infer<typeof esquemaEntrada>;

type Abrir = (url: string) => Promise<ZipRemoto>;

/** Abre o zip da eleição; devolve null se ele não existe (404). */
async function abrirOuNada(abrir: Abrir, url: string): Promise<ZipRemoto | null> {
  try {
    return await abrir(url);
  } catch (e) {
    if (e instanceof ErroHttp && e.status === 404) return null;
    throw e;
  }
}

export async function extrair(
  abrir: Abrir = (url) => abrirZipRemoto(url),
  hoje: Date = new Date(),
): Promise<Entrada> {
  const ultimo = hoje.getFullYear() - (hoje.getFullYear() % 2);
  const entrada: Entrada = {};
  for (let ano = PRIMEIRO_ANO; ano <= ultimo; ano += 2) {
    const zip = await abrirOuNada(abrir, urlDoAno(ano));
    const arquivo = arquivoDoPiaui(ano);
    const eleicao = zip ? lerEleicao(await zip.ler(arquivo), arquivo, ano) : null;
    if (eleicao) {
      entrada[String(ano)] = eleicao;
    } else if (ano !== ultimo) {
      // Só a eleição do ano corrente pode ainda não ter acontecido ou não estar publicada.
      throw new Error(
        `${arquivo}: sem o 1º turno de Floriano (${zip ? "arquivo sem a eleição" : "zip não encontrado"})`,
      );
    }
  }
  return entrada;
}

// ---------------------------------------------------------------------------------------------
// Transformação

type Definicao = Omit<Indicador, "eixo" | "granularidade" | "nivel_territorial">;

const LIMITE =
  "Conta o 1º turno de cada eleição. As eleições municipais (prefeito e vereador) e as gerais (governador, deputados, senador e presidente) se alternam a cada 2 anos, e a abstenção costuma ser diferente entre elas. Eleitor apto é quem tem título em Floriano, não quem mora aqui: quem se mudou ou morreu pode continuar no cadastro até a Justiça Eleitoral atualizá-lo, o que aumenta a abstenção. O número de aptos também pode cair quando a Justiça Eleitoral revisa o cadastro e cancela títulos. Não inclui o voto em trânsito.";

export const INDICADORES: Definicao[] = [
  {
    codigo: "tse_eleitores_aptos",
    nome: "Eleitores aptos a votar",
    descricao:
      "Número de eleitores com título em Floriano aptos a votar no 1º turno de cada eleição.",
    unidade: "eleitores",
    formula:
      "Soma de QT_APTOS das zonas eleitorais de Floriano (código TSE 10774) no 1º turno, na votação para prefeito (eleições municipais) ou governador (eleições gerais).",
    como_ler:
      "Mostra quantas pessoas podem votar no município. Cresce com a população adulta e com novos títulos.",
    limitacoes: LIMITE,
    casas_decimais: 0,
    ordem: 10,
  },
  {
    codigo: "tse_abstencao",
    nome: "Abstenção nas eleições",
    descricao: "Parte dos eleitores aptos que não foi votar no 1º turno de cada eleição.",
    unidade: "%",
    formula:
      "(soma de QT_ABSTENCOES ÷ soma de QT_APTOS das zonas de Floriano) × 100, no 1º turno, na votação para prefeito ou governador. O comparecimento é 100% menos a abstenção.",
    como_ler:
      "Quanto menor, mais eleitores foram votar. Compare de preferência eleições do mesmo tipo (municipal com municipal, geral com geral).",
    limitacoes: LIMITE,
    casas_decimais: 1,
    ordem: 20,
  },
];

const NOMES_DO_TIPO = { municipal: "Eleições municipais", geral: "Eleições gerais" } as const;
const CARGO_DO_TIPO = { municipal: "prefeito", geral: "governador" } as const;

export function transformar(bruto: unknown): Lote {
  const entrada = esquemaEntrada.parse(bruto);
  const anos = Object.keys(entrada).sort();
  if (!anos.length) throw new Error("nenhuma eleição na entrada");
  const valores: Valor[] = [];
  for (const ano of anos) {
    const e = entrada[ano]!;
    for (const z of e.zonas) {
      if (z.comparecimento + z.abstencoes !== z.aptos) {
        throw new Error(`${e.arquivo}, zona ${z.zona}: comparecimento + abstenções ≠ aptos`);
      }
    }
    const aptos = e.zonas.reduce((s, z) => s + z.aptos, 0);
    const abstencoes = e.zonas.reduce((s, z) => s + z.abstencoes, 0);
    // Em 1994 o TSE não registrava a zona (-3, "#NE").
    const zonas = e.zonas
      .map((z) => z.zona)
      .filter((z) => Number(z) > 0)
      .sort((a, b) => Number(a) - Number(b));
    const textoZonas =
      zonas.length > 1 ? `; zonas ${zonas.join(" e ")}` : zonas.length ? `; zona ${zonas[0]}` : "";
    const observacao =
      `${NOMES_DO_TIPO[e.tipo]} de ${ano}, 1º turno (${e.data}), votação para ${CARGO_DO_TIPO[e.tipo]}${textoZonas}. ` +
      `TSE, arquivo ${e.arquivo}.`;
    const base = {
      territorio_codigo: MUNICIPIO,
      periodo: periodoAnual(ano),
      situacao: "ok" as const,
      observacao,
    };
    valores.push({ ...base, indicador_codigo: "tse_eleitores_aptos", valor: aptos });
    valores.push({
      ...base,
      indicador_codigo: "tse_abstencao",
      valor: Number(((abstencoes / aptos) * 100).toFixed(2)),
    });
  }

  return validarLote({
    fonte: FONTE,
    territorios: [],
    indicadores: INDICADORES.map((i) => ({
      ...i,
      eixo: "participacao",
      granularidade: "bienal",
      nivel_territorial: "municipio",
    })),
    valores,
  });
}
