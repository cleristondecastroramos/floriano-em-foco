// INEP — Índice de Desenvolvimento da Educação Básica (Ideb), resultados por município.
// Página oficial: https://www.gov.br/inep/pt-br/areas-de-atuacao/pesquisas-estatisticas-e-indicadores/ideb/resultados
// Confirmado em 17/12/2026, na divulgação do Ideb 2025:
//   - um .zip por etapa (anos iniciais, anos finais e ensino médio), com um .xlsx e um .ods de
//     mesmo conteúdo; cada arquivo traz a série inteira (2005 a 2025; ensino médio, 2017 a 2025)
//   - uma planilha; título da etapa em A4; cabeçalho na linha 7 (A = UF, B = código IBGE do
//     município, C = nome, D = rede) e, mais abaixo, a linha de códigos (VL_OBSERVADO_<ano>)
//   - uma linha por município e rede (Estadual, Municipal, Federal e Pública); usamos "Pública"
//   - a coluna de cada edição muda de etapa para etapa: é achada pelo título "IDEB <ano>"
//     da linha 7 e conferida pelo código VL_OBSERVADO_<ano>
//   - "-" quando o índice não foi calculado para a rede; nota (2) ou (1): o Ideb 2021 foi
//     afetado pela pandemia (nota informativa do Ideb 2021)
// O cabeçalho é conferido antes de ler os números: se o INEP mudar o leiaute, a carga falha
// em vez de gravar a coluna errada.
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

export const CODIGO_FONTE = "inep_ideb";
const TERRITORIO = "2203909";
const REDE = "Pública";

const RESULTADOS = "https://download.inep.gov.br/ideb/resultados";

/**
 * Edição mais recente do Ideb e o arquivo de cada etapa, copiados da página de resultados.
 * A cada nova edição (a cada dois anos), o INEP publica arquivos novos com a série inteira:
 * confira o leiaute e troque os endereços aqui.
 */
export const ETAPAS = {
  anos_iniciais: {
    arquivo: `${RESULTADOS}/divulgacao_anos_iniciais_municipios_2025.zip`,
    titulo: "Ensino Fundamental Regular - Anos Iniciais",
  },
  anos_finais: {
    arquivo: `${RESULTADOS}/divulgacao_anos_finais_municipios_2025.zip`,
    titulo: "Ensino Fundamental Regular - Anos Finais",
  },
  ensino_medio: {
    arquivo: `${RESULTADOS}/divulgacao_ensino_medio_municipios_2025.zip`,
    titulo: "Ensino Médio Regular",
  },
} as const;
export type Etapa = keyof typeof ETAPAS;

const CABECALHO: Readonly<Record<string, string>> = {
  A: "Sigla da UF",
  B: "Código do Município",
  C: "Nome do Município",
  D: "Rede",
};

const esquemaEtapa = z.object({
  titulo: z.string(),
  cabecalho: z.record(z.string(), z.string()),
  /** Coluna de cada edição: título na linha 7 e código na linha de códigos. */
  edicoes: z.array(z.object({ coluna: z.string(), titulo: z.string(), codigo: z.string() })),
  floriano: z.record(z.string(), z.string()),
});
const esquemaBruto = z.object({
  anos_iniciais: esquemaEtapa,
  anos_finais: esquemaEtapa,
  ensino_medio: esquemaEtapa,
});
export type Bruto = z.infer<typeof esquemaBruto>;

/** "IDEB\r\n20212\r\n(N x P)" → 2021 (o dígito depois do ano é a chamada de nota). */
export function anoDoTitulo(titulo: string): number | null {
  const m = /^IDEB\s+(\d{4})\d?\s+\(N x P\)$/.exec(titulo.trim());
  return m ? Number(m[1]) : null;
}

/** Extrai da planilha só o título, o cabeçalho, as colunas do Ideb e a linha de Floriano. */
export function extrairEtapa(linhas: Linha[]) {
  const porNumero = new Map(linhas.map((l) => [l.numero, l.celulas]));
  const titulo = porNumero.get(4)?.["A"] ?? "";
  const linha7 = porNumero.get(7) ?? {};
  const cabecalho: Record<string, string> = {};
  for (const c of Object.keys(CABECALHO)) cabecalho[c] = linha7[c] ?? "";

  const codigos = linhas.find((l) =>
    Object.values(l.celulas).some((v) => v.startsWith("VL_OBSERVADO_")),
  );
  const edicoes = Object.entries(linha7)
    .filter(([, texto]) => /^IDEB\s/.test(texto.trim()))
    .map(([coluna, texto]) => ({
      coluna,
      titulo: texto,
      codigo: codigos?.celulas[coluna] ?? "",
    }));

  const linhasFloriano = linhas.filter(
    (l) => l.celulas["B"]?.trim() === TERRITORIO && l.celulas["D"]?.trim() === REDE,
  );
  if (linhasFloriano.length !== 1) {
    throw new Error(`esperava 1 linha de Floriano (rede ${REDE}), achei ${linhasFloriano.length}`);
  }
  const floriano: Record<string, string> = {};
  for (const c of [...Object.keys(CABECALHO), ...edicoes.map((e) => e.coluna)]) {
    floriano[c] = linhasFloriano[0]!.celulas[c] ?? "";
  }
  return { titulo, cabecalho, edicoes, floriano };
}

const LIMITACAO_COMUM =
  "Calculado a cada dois anos, só para escolas públicas com número mínimo de alunos no Saeb. " +
  "O Ideb de 2021 foi afetado pela pandemia (ver a nota informativa do INEP) e deve ser " +
  "comparado com cuidado.";

const INDICADORES: (Omit<
  Indicador,
  "eixo" | "granularidade" | "nivel_territorial" | "casas_decimais" | "unidade"
> & { etapa: Etapa })[] = [
  {
    codigo: "inep_ideb_anos_iniciais",
    nome: "Ideb dos anos iniciais",
    descricao: "Ideb do 1º ao 5º ano do ensino fundamental, nas escolas públicas do município.",
    formula: "Nota média padronizada no Saeb (N) multiplicada pelo indicador de rendimento (P).",
    como_ler:
      "Vai de 0 a 10: quanto maior, melhor. Junta o aprendizado medido no Saeb (português e " +
      "matemática) com a aprovação dos alunos.",
    limitacoes: `${LIMITACAO_COMUM} Escolas privadas não entram no cálculo municipal.`,
    ordem: 60,
    etapa: "anos_iniciais",
  },
  {
    codigo: "inep_ideb_anos_finais",
    nome: "Ideb dos anos finais",
    descricao: "Ideb do 6º ao 9º ano do ensino fundamental, nas escolas públicas do município.",
    formula: "Nota média padronizada no Saeb (N) multiplicada pelo indicador de rendimento (P).",
    como_ler:
      "Vai de 0 a 10: quanto maior, melhor. Junta o aprendizado medido no Saeb (português e " +
      "matemática) com a aprovação dos alunos.",
    limitacoes: `${LIMITACAO_COMUM} Escolas privadas não entram no cálculo municipal.`,
    ordem: 70,
    etapa: "anos_finais",
  },
  {
    codigo: "inep_ideb_ensino_medio",
    nome: "Ideb do ensino médio",
    descricao: "Ideb do ensino médio regular, nas escolas públicas do município.",
    formula: "Nota média padronizada no Saeb (N) multiplicada pelo indicador de rendimento (P).",
    como_ler:
      "Vai de 0 a 10: quanto maior, melhor. Junta o aprendizado medido no Saeb (português e " +
      "matemática) com a aprovação dos alunos.",
    limitacoes:
      `${LIMITACAO_COMUM} Por município, só existe desde 2017. ` +
      "Inclui as escolas estaduais e federais.",
    ordem: 80,
    etapa: "ensino_medio",
  },
];

function lerNota(texto: string): Pick<Valor, "valor" | "situacao" | "observacao"> {
  const limpo = texto.trim();
  if (/^\d+(\.\d+)?$/.test(limpo)) {
    // A planilha guarda o número em ponto flutuante (4.4000000000000004); o INEP divulga
    // o Ideb com uma casa decimal.
    return { valor: Math.round(Number(limpo) * 10) / 10, situacao: "ok", observacao: null };
  }
  if (limpo === "-") {
    return {
      valor: null,
      situacao: "indisponivel",
      observacao: "o INEP não calculou o Ideb da rede pública nesta edição",
    };
  }
  throw new Error(`célula inesperada no Ideb: "${limpo}"`);
}

export const FONTE: Fonte = {
  codigo: CODIGO_FONTE,
  nome: "Índice de Desenvolvimento da Educação Básica (Ideb)",
  orgao: "INEP",
  url: "https://www.gov.br/inep/pt-br/areas-de-atuacao/pesquisas-estatisticas-e-indicadores/ideb/resultados",
  licenca:
    "Conteúdo do portal do INEP sob Creative Commons Atribuição-SemDerivações 3.0; " +
    "os números são reproduzidos sem alteração, com citação da fonte.",
  periodicidade: "a cada dois anos (anos ímpares)",
  descricao: "Ideb da rede pública de Floriano: anos iniciais, anos finais e ensino médio.",
};

export function transformar(entrada: unknown): Lote {
  const bruto = esquemaBruto.parse(entrada);
  const valores: Valor[] = [];
  for (const ind of INDICADORES) {
    const etapa = bruto[ind.etapa];
    if (etapa.titulo.trim() !== ETAPAS[ind.etapa].titulo) {
      throw new Error(`título inesperado no Ideb (${ind.etapa}): "${etapa.titulo.slice(0, 80)}"`);
    }
    for (const [coluna, esperado] of Object.entries(CABECALHO)) {
      if (etapa.cabecalho[coluna]?.trim() !== esperado) {
        throw new Error(
          `leiaute do Ideb mudou (${ind.etapa}): ${coluna}7 = "${etapa.cabecalho[coluna] ?? ""}", ` +
            `esperado "${esperado}"`,
        );
      }
    }
    if (etapa.floriano["C"]?.trim() !== "Floriano" || etapa.floriano["D"]?.trim() !== REDE) {
      throw new Error(`linha de Floriano inválida no Ideb (${ind.etapa})`);
    }
    if (etapa.edicoes.length === 0) throw new Error(`nenhuma coluna do Ideb em ${ind.etapa}`);
    for (const edicao of etapa.edicoes) {
      const ano = anoDoTitulo(edicao.titulo);
      if (ano === null || edicao.codigo.trim() !== `VL_OBSERVADO_${ano}`) {
        throw new Error(
          `leiaute do Ideb mudou (${ind.etapa}): coluna ${edicao.coluna} tem título ` +
            `"${edicao.titulo.replace(/\s+/g, " ")}" e código "${edicao.codigo}"`,
        );
      }
      valores.push({
        indicador_codigo: ind.codigo,
        territorio_codigo: TERRITORIO,
        periodo: periodoAnual(ano),
        ...lerNota(etapa.floriano[edicao.coluna] ?? ""),
      });
    }
  }

  return validarLote({
    fonte: FONTE,
    territorios: [],
    indicadores: INDICADORES.map(({ etapa: _e, ...r }) => ({
      ...r,
      eixo: "educacao",
      unidade: "pontos (0 a 10)",
      granularidade: "bienal",
      nivel_territorial: "municipio",
      casas_decimais: 1,
    })),
    valores,
  });
}

export async function extrair(
  opcoes: { baixar?: (url: string) => Promise<Uint8Array> } = {},
): Promise<Bruto> {
  const baixar = opcoes.baixar ?? ((url: string) => buscarBytes(url));
  const lerEtapa = async (etapa: Etapa) => {
    const zip = await baixar(ETAPAS[etapa].arquivo);
    const dentro = unzipSync(zip, { filter: (f) => f.name.toLowerCase().endsWith(".xlsx") });
    const arquivos = Object.values(dentro);
    if (arquivos.length !== 1) {
      throw new Error(`esperava 1 .xlsx no zip do Ideb (${etapa}), achei ${arquivos.length}`);
    }
    const pasta = abrirXlsx(arquivos[0]!);
    if (pasta.planilhas.length !== 1) {
      throw new Error(`esperava 1 planilha no Ideb (${etapa}), achei ${pasta.planilhas.length}`);
    }
    return extrairEtapa(pasta.lerPlanilha(pasta.planilhas[0]!));
  };
  // Uma etapa por vez, para não manter os três arquivos na memória.
  const anos_iniciais = await lerEtapa("anos_iniciais");
  const anos_finais = await lerEtapa("anos_finais");
  const ensino_medio = await lerEtapa("ensino_medio");
  return { anos_iniciais, anos_finais, ensino_medio };
}
