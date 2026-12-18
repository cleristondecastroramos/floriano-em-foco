// MapBiomas Brasil — cobertura e uso da terra e perda de vegetação nativa, por município.
//
// Estatísticas em https://brasil.mapbiomas.org/downloads/estatisticas/ (conferido em 18/12/2026):
//   - Cobertura: "MAPBIOMAS_BRAZIL-COL.11-BIOME_STATE_MUNICIPALITY.xlsx" (no Google Drive, dentro de
//     um .zip), aba COVERAGE_11. Uma linha por bioma, município e classe, com a área em hectares de
//     cada ano (colunas 1985 a 2025). Floriano tem linhas na Caatinga e no Cerrado: somamos.
//   - Perda de vegetação nativa: "MAPBIOMAS-BRAZIL-DEFORESTATION-ANNUAL-MUNICIPALITY-COLLECTION_11.xlsx",
//     aba ANNUAL_DEFORESTATION. Uma linha por bioma, município, transição e classe, com hectares de
//     1987 a 2025. TRANSITION_CLASS_ID 4 = perda de vegetação primária, 6 = de vegetação secundária.
//   - Licença CC BY 4.0, uso mediante referência. A citação exigida (aba READ_ME) traz a coleção e a
//     data de acesso; ver src/lib/mapbiomas.ts.
//   - Legenda e códigos: "Códigos das classes da legenda da Coleção 11" (13/08/2026).
//
// Carga manual, uma vez por coleção, com os arquivos baixados no computador:
//   MAPBIOMAS_COBERTURA=<.zip ou .xlsx> MAPBIOMAS_PERDA=<.xlsx> npm run ingestao:mapbiomas
// MAPBIOMAS_ACESSO (AAAA-MM-DD) informa a data de acesso; sem ela, vale a data de modificação do
// arquivo de cobertura (a data do download).
import { readFileSync, statSync } from "node:fs";
import { basename } from "node:path";

import { unzipSync } from "fflate";
import { z } from "zod";

import {
  AVISO_ULTIMO_ANO_COBERTURA,
  AVISO_ULTIMO_ANO_PERDA,
  CODIGO_FONTE_MAPBIOMAS,
  URL_ESTATISTICAS_MAPBIOMAS,
  observacaoMapbiomas,
} from "../../src/lib/mapbiomas.ts";
import { periodoAnual, validarLote, type Fonte, type Indicador, type Lote } from "../lote.ts";
import { abrirXlsx, type Pasta } from "../xlsx.ts";

export const CODIGO_FONTE = CODIGO_FONTE_MAPBIOMAS;
export const SOB_PEDIDO = true;
const MUNICIPIO = "2203909";

/** Anos de cada coleção aceita. Coleção nova exige conferir a documentação e incluir aqui. */
export const COLECOES: Readonly<
  Record<string, { cobertura: [number, number]; perda: [number, number] }>
> = {
  "11": { cobertura: [1985, 2025], perda: [1987, 2025] },
};

export const FONTE: Fonte = {
  codigo: CODIGO_FONTE,
  nome: "MapBiomas Brasil — cobertura e uso da terra e perda de vegetação nativa",
  orgao: "Projeto MapBiomas (rede de universidades, ONGs e empresas de tecnologia)",
  url: URL_ESTATISTICAS_MAPBIOMAS,
  licenca:
    "CC BY 4.0, uso mediante referência. Citação exigida: Projeto MapBiomas – Coleção [versão] da Série Anual de Mapas de Cobertura e Uso da Terra do Brasil, acessado em [data] através do link: https://brasil.mapbiomas.org/downloads/estatisticas/. A coleção e a data de acesso de cada valor estão na página do indicador e no download.",
  periodicidade: "anual (uma coleção nova por ano; cada coleção revê toda a série)",
  descricao:
    "Mapas anuais de cobertura e uso da terra feitos com imagens de satélite (30 m). Mostramos a área de cada tipo de cobertura em Floriano e a perda de vegetação nativa, sempre de uma única coleção.",
};

// ---------------------------------------------------------------------------------------------
// Classes da legenda da Coleção 11 e grupos usados nos indicadores

/** Todos os códigos da legenda da Coleção 11, mais 27 (não observado). */
export const CLASSES_DA_LEGENDA = new Set([
  1, 3, 4, 5, 6, 7, 49, 10, 11, 12, 29, 32, 50, 77, 84, 14, 15, 18, 19, 20, 35, 36, 39, 40, 41, 46,
  47, 48, 62, 9, 21, 22, 23, 24, 25, 30, 75, 91, 26, 31, 33, 27,
]);

const AGRICULTURA = [18, 19, 39, 20, 40, 62, 41, 36, 46, 47, 35, 48];

type Definicao = Omit<Indicador, "eixo" | "granularidade" | "nivel_territorial">;

type DefinicaoCobertura = Definicao & { classes: readonly number[] };

const LIMITACOES_COBERTURA =
  "Os mapas são feitos por classificação automática de imagens de satélite com pixels de 30 m e têm erros; o MapBiomas publica a acurácia de cada coleção. Cada coleção nova revê toda a série, por isso valores de coleções diferentes não devem ser comparados: aqui todos os anos vêm da mesma coleção, indicada em cada valor. " +
  AVISO_ULTIMO_ANO_COBERTURA;

const cobertura = (
  codigo: string,
  nome: string,
  classes: readonly number[],
  ordem: number,
  textos: { descricao: string; como_ler: string; limitacoes?: string },
): DefinicaoCobertura => ({
  codigo,
  nome,
  classes,
  ordem,
  unidade: "ha",
  casas_decimais: 0,
  descricao: textos.descricao,
  formula: `Soma das áreas (ha) das linhas de Floriano (código ${MUNICIPIO}) na Caatinga e no Cerrado com classe ${classes.join(", ")} na tabela municipal de cobertura do MapBiomas.`,
  como_ler: textos.como_ler,
  limitacoes: textos.limitacoes ?? LIMITACOES_COBERTURA,
});

export const INDICADORES_COBERTURA: readonly DefinicaoCobertura[] = [
  cobertura("mapbiomas_vegetacao_nativa", "Vegetação nativa", [3, 4, 12], 20, {
    descricao:
      "Área de Floriano coberta por vegetação nativa: formação florestal, formação savânica e formação campestre.",
    como_ler:
      "Agrupamos três classes da legenda oficial do MapBiomas: “Formação florestal”, “Formação savânica” e “Formação campestre”. Cada uma tem sua própria página. Um número menor que o do ano anterior indica que parte da vegetação nativa virou outro uso ou cobertura.",
    limitacoes:
      LIMITACOES_COBERTURA +
      " O grupo não inclui “Campo alagado e área pantanosa” nem “Afloramento rochoso”, que o MapBiomas classifica à parte; o indicador de perda de vegetação nativa usa um agrupamento próprio do MapBiomas, que inclui o campo alagado.",
  }),
  cobertura("mapbiomas_formacao_florestal", "Formação florestal", [3], 22, {
    descricao: "Área de Floriano mapeada como “Formação florestal” na legenda do MapBiomas.",
    como_ler:
      "É a classe que o MapBiomas chama de “Formação florestal”: na legenda oficial, vegetação com predomínio de árvores que formam um dossel contínuo, como matas ciliares, matas secas e cerradão. Faz parte do grupo “Vegetação nativa”.",
  }),
  cobertura("mapbiomas_formacao_savanica", "Formação savânica", [4], 23, {
    descricao: "Área de Floriano mapeada como “Formação savânica” na legenda do MapBiomas.",
    como_ler:
      "É a classe que o MapBiomas chama de “Formação savânica”: na legenda oficial, vegetação com árvores e arbustos de dossel semicontínuo e estrato herbáceo, como o cerrado sensu stricto e a savana-estépica arborizada da caatinga. Faz parte do grupo “Vegetação nativa”.",
  }),
  cobertura("mapbiomas_formacao_campestre", "Formação campestre", [12], 24, {
    descricao: "Área de Floriano mapeada como “Formação campestre” na legenda do MapBiomas.",
    como_ler:
      "É a classe que o MapBiomas chama de “Formação campestre”: na legenda oficial, vegetação aberta dominada por espécies herbáceas, com poucas árvores ou nenhuma, como o campo sujo e o campo limpo. Faz parte do grupo “Vegetação nativa”.",
  }),
  cobertura("mapbiomas_pastagem", "Pastagem", [15], 25, {
    descricao: "Área de Floriano mapeada como “Pastagem” na legenda do MapBiomas.",
    como_ler:
      "Na legenda oficial, áreas de pastagem plantada, ligadas à atividade agropecuária; o pasto nativo é mapeado, em geral, como formação campestre. Não inclui o “Mosaico de usos”, que tem página própria.",
  }),
  cobertura("mapbiomas_agricultura", "Agricultura", AGRICULTURA, 26, {
    descricao:
      "Área de Floriano mapeada como “Agricultura” na legenda do MapBiomas, com todas as suas subclasses (lavouras temporárias e perenes).",
    como_ler:
      "Soma da classe “Agricultura” e de todas as suas subclasses, como soja e outras lavouras temporárias. Não inclui o “Mosaico de usos”, que tem página própria.",
  }),
  cobertura("mapbiomas_mosaico_de_usos", "Mosaico de usos", [21], 27, {
    descricao: "Área de Floriano mapeada como “Mosaico de usos” na legenda do MapBiomas.",
    como_ler:
      "Áreas de uso agropecuário em que o mapa não consegue separar pasto de agricultura. Mostramos como categoria própria, sem somar à pastagem ou à agricultura.",
  }),
  cobertura("mapbiomas_area_urbanizada", "Área urbanizada", [24], 28, {
    descricao: "Área de Floriano mapeada como “Área urbanizada” na legenda do MapBiomas.",
    como_ler:
      "Na legenda oficial, áreas com densidade significativa de edificações e vias, incluindo infraestrutura. Mede a área construída vista do satélite, não o perímetro urbano definido em lei.",
  }),
  cobertura("mapbiomas_rio_lago", "Rio, lago e oceano", [33], 29, {
    descricao:
      "Área de Floriano mapeada como “Rio, lago e oceano” na legenda do MapBiomas (superfície de água).",
    como_ler: "Superfície de água vista do satélite, como o leito do rio Parnaíba.",
  }),
];

export const INDICADOR_PERDA: Definicao = {
  codigo: "mapbiomas_perda_vegetacao_nativa",
  nome: "Perda de vegetação nativa",
  descricao:
    "Área de vegetação nativa de Floriano que passou a uso humano (pasto, agricultura, mosaico de usos, área urbana e outros) no ano.",
  unidade: "ha",
  formula: `Soma das áreas (ha) das linhas de Floriano (código ${MUNICIPIO}) na Caatinga e no Cerrado com TRANSITION_CLASS_ID 4 (perda de vegetação primária) e 6 (perda de vegetação secundária) na tabela municipal de perda de vegetação nativa do MapBiomas.`,
  como_ler:
    "Quanto menor, melhor. Conta só as passagens de classes nativas (formações florestal, savânica e campestre e campo alagado, no agrupamento do MapBiomas) para usos humanos, identificadas no mapa de cobertura de cada ano; mudanças entre classes nativas não contam. Somamos a perda de vegetação primária e a de secundária, que o MapBiomas separa.",
  limitacoes:
    "A separação entre vegetação primária e secundária não é mostrada: a vegetação secundária é outro produto do MapBiomas, com outro período, e pode entrar numa fase futura. A perda é confirmada pelo uso humano no ano seguinte; por isso a série começa em 1987. Cada coleção nova revê toda a série; aqui todos os anos vêm da mesma coleção. " +
    AVISO_ULTIMO_ANO_PERDA,
  casas_decimais: 0,
  ordem: 21,
};

// ---------------------------------------------------------------------------------------------
// Extração: lê as planilhas baixadas e guarda só as linhas de Floriano

type Registro = Record<string, string>;

const esquemaTabela = z.object({
  arquivo: z.string().min(1),
  linhas: z.array(z.record(z.string(), z.string())).min(1),
});
const esquemaEntrada = z.object({
  acesso: z.iso.date(),
  colecao: z.string().regex(/^\d+(\.\d+)?$/),
  cobertura: esquemaTabela,
  perda: esquemaTabela,
});
export type Entrada = z.infer<typeof esquemaEntrada>;

/** Linhas da planilha com o código de Floriano, como registros {coluna do cabeçalho: valor}. */
export function linhasDeFloriano(pasta: Pasta, prefixoDaAba: string, onde: string): Registro[] {
  const aba = pasta.planilhas.find((p) => p.toUpperCase().startsWith(prefixoDaAba));
  if (!aba) throw new Error(`${onde}: aba ${prefixoDaAba}* não encontrada`);
  const indice = pasta.indiceDoTexto(MUNICIPIO);
  // O código do município é texto compartilhado: só montamos as linhas que o citam.
  const marca = indice === undefined ? `>${MUNICIPIO}<` : `<v>${indice}</v>`;
  const linhas = pasta.lerPlanilha(aba, (xml, numero) => numero === 1 || xml.includes(marca));
  const [cabecalho, ...resto] = linhas;
  if (!cabecalho || cabecalho.numero !== 1) throw new Error(`${onde}: cabeçalho ausente`);
  const nomes = Object.entries(cabecalho.celulas);
  const registros = resto.map((l) =>
    Object.fromEntries(nomes.map(([col, nome]) => [nome.trim(), (l.celulas[col] ?? "").trim()])),
  );
  return registros.filter((r) => campo(r, "geocode") === MUNICIPIO);
}

/** Lê a coluna sem diferença de maiúsculas (a cobertura usa "geocode"; a perda, "GEOCODE"). */
function campo(r: Registro, nome: string): string | undefined {
  const chave = Object.keys(r).find((k) => k.toLowerCase() === nome.toLowerCase());
  return chave === undefined ? undefined : r[chave];
}

/** Coleção pelo nome do arquivo de cobertura (ex.: MAPBIOMAS_BRAZIL-COL.11-...). */
export function colecaoDoArquivo(nome: string): string {
  const m = /COL(?:LECTION)?[._-]?(\d+(?:\.\d+)?)/i.exec(nome);
  if (!m) throw new Error(`não achei a coleção no nome do arquivo ${nome}`);
  return m[1]!;
}

function xlsxDoArquivo(caminho: string): { nome: string; bytes: Uint8Array } {
  const bytes = new Uint8Array(readFileSync(caminho));
  if (!caminho.toLowerCase().endsWith(".zip")) return { nome: basename(caminho), bytes };
  const dentro = unzipSync(bytes, { filter: (f) => f.name.toLowerCase().endsWith(".xlsx") });
  const nomes = Object.keys(dentro);
  if (nomes.length !== 1) throw new Error(`esperava um .xlsx em ${caminho}, achei ${nomes.length}`);
  return { nome: basename(nomes[0]!), bytes: dentro[nomes[0]!]! };
}

export async function extrair(ambiente: NodeJS.ProcessEnv = process.env): Promise<Entrada> {
  const caminhoCobertura = ambiente["MAPBIOMAS_COBERTURA"];
  const caminhoPerda = ambiente["MAPBIOMAS_PERDA"];
  if (!caminhoCobertura || !caminhoPerda) {
    throw new Error(
      "informe os arquivos baixados de " +
        URL_ESTATISTICAS_MAPBIOMAS +
        " em MAPBIOMAS_COBERTURA (.zip ou .xlsx) e MAPBIOMAS_PERDA (.xlsx); ver docs/ingestao.md",
    );
  }
  const acesso =
    ambiente["MAPBIOMAS_ACESSO"] ?? statSync(caminhoCobertura).mtime.toISOString().slice(0, 10);

  const cob = xlsxDoArquivo(caminhoCobertura);
  const linhasCobertura = linhasDeFloriano(abrirXlsx(cob.bytes), "COVERAGE", cob.nome);
  const perda = xlsxDoArquivo(caminhoPerda);
  const linhasPerda = linhasDeFloriano(abrirXlsx(perda.bytes), "ANNUAL_DEFORESTATION", perda.nome);
  return {
    acesso,
    colecao: colecaoDoArquivo(cob.nome),
    cobertura: { arquivo: cob.nome, linhas: linhasCobertura },
    perda: { arquivo: perda.nome, linhas: linhasPerda },
  };
}

// ---------------------------------------------------------------------------------------------
// Transformação

/** Hectares de uma célula: vazia vale zero (nenhuma área mapeada na classe naquele ano). */
function hectares(texto: string | undefined, onde: string): number {
  if (texto === undefined || texto === "") return 0;
  const n = Number(texto);
  if (!Number.isFinite(n) || n < 0) throw new Error(`${onde}: área inválida "${texto}"`);
  return n;
}

function inteiro(r: Registro, nome: string, onde: string): number {
  const texto = campo(r, nome);
  const n = Number(texto);
  if (!texto || !Number.isInteger(n))
    throw new Error(`${onde}: coluna ${nome} inválida "${texto}"`);
  return n;
}

/** Coluna do ano: "1985" na cobertura, "y1987" na perda. */
function colunaDoAno(r: Registro, ano: number, onde: string): string | undefined {
  for (const nome of [String(ano), `y${ano}`]) if (nome in r) return r[nome];
  throw new Error(`${onde}: coluna do ano ${ano} ausente`);
}

const arredondar = (n: number) => Math.round(n * 100) / 100;

const anos = ([inicio, fim]: [number, number]) =>
  Array.from({ length: fim - inicio + 1 }, (_, i) => inicio + i);

export function transformar(bruto: unknown): Lote {
  const entrada = esquemaEntrada.parse(bruto);
  const { colecao, acesso } = entrada;
  const faixa = COLECOES[colecao];
  if (!faixa) {
    throw new Error(
      `coleção ${colecao} não conferida: confira a documentação e inclua os anos em COLECOES`,
    );
  }

  // ---- Cobertura
  const anosCobertura = anos(faixa.cobertura);
  const porClasse = new Map<number, number[]>();
  for (const [i, r] of entrada.cobertura.linhas.entries()) {
    const onde = `${entrada.cobertura.arquivo}, linha ${i + 1} de Floriano`;
    const classe = inteiro(r, "class", onde);
    if (!CLASSES_DA_LEGENDA.has(classe)) {
      throw new Error(`${onde}: classe ${classe} fora da legenda da Coleção ${colecao}`);
    }
    const soma = porClasse.get(classe) ?? anosCobertura.map(() => 0);
    anosCobertura.forEach((ano, j) => {
      soma[j]! += hectares(colunaDoAno(r, ano, onde), `${onde}, ${ano}`);
    });
    porClasse.set(classe, soma);
  }
  // Conferência: a soma de todas as classes é a área do município, igual em todos os anos.
  const totais = anosCobertura.map((_, j) =>
    [...porClasse.values()].reduce((t, soma) => t + soma[j]!, 0),
  );
  const menor = Math.min(...totais);
  const maior = Math.max(...totais);
  if (menor <= 0 || maior - menor > 1) {
    throw new Error(
      `${entrada.cobertura.arquivo}: área total de Floriano varia entre os anos (${menor} a ${maior} ha)`,
    );
  }

  const observacao = (ano: number, ultimo: number, aviso: string) =>
    observacaoMapbiomas(
      colecao,
      acesso,
      ano === ultimo ? `Último ano da série: ${aviso}` : undefined,
    );

  const valoresCobertura = INDICADORES_COBERTURA.flatMap((ind) =>
    anosCobertura.map((ano, j) => ({
      indicador_codigo: ind.codigo,
      territorio_codigo: MUNICIPIO,
      periodo: periodoAnual(ano),
      valor: arredondar(ind.classes.reduce((t, c) => t + (porClasse.get(c)?.[j] ?? 0), 0)),
      situacao: "ok" as const,
      observacao: observacao(ano, faixa.cobertura[1], AVISO_ULTIMO_ANO_COBERTURA),
    })),
  );

  // ---- Perda de vegetação nativa
  const anosPerda = anos(faixa.perda);
  const perda = anosPerda.map(() => 0);
  for (const [i, r] of entrada.perda.linhas.entries()) {
    const onde = `${entrada.perda.arquivo}, linha ${i + 1} de Floriano`;
    const daColecao = campo(r, "COLLECTION");
    if (daColecao !== colecao) {
      throw new Error(`${onde}: coleção ${daColecao}, diferente da cobertura (${colecao})`);
    }
    const transicao = inteiro(r, "TRANSITION_CLASS_ID", onde);
    if (transicao !== 4 && transicao !== 6) {
      throw new Error(`${onde}: TRANSITION_CLASS_ID ${transicao} inesperado (esperava 4 ou 6)`);
    }
    anosPerda.forEach((ano, j) => {
      perda[j]! += hectares(colunaDoAno(r, ano, onde), `${onde}, ${ano}`);
    });
  }
  const valoresPerda = anosPerda.map((ano, j) => ({
    indicador_codigo: INDICADOR_PERDA.codigo,
    territorio_codigo: MUNICIPIO,
    periodo: periodoAnual(ano),
    valor: arredondar(perda[j]!),
    situacao: "ok" as const,
    observacao: observacao(
      ano,
      faixa.perda[1],
      "sem o ano seguinte para confirmar a perda; ver as limitações.",
    ),
  }));

  const comum = {
    eixo: "meio_ambiente",
    granularidade: "anual",
    nivel_territorial: "municipio",
  } as const;
  return validarLote({
    fonte: FONTE,
    territorios: [],
    indicadores: [
      ...INDICADORES_COBERTURA.map(({ classes: _classes, ...ind }) => ({ ...ind, ...comum })),
      { ...INDICADOR_PERDA, ...comum },
    ],
    valores: [...valoresCobertura, ...valoresPerda],
  });
}
