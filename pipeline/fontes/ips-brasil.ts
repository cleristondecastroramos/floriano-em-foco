// IPS Brasil (Índice de Progresso Social) para Floriano, edições 2024, 2025 e 2026.
//
// Dados: exportação em CSV do portal (https://ipsbrasil.org.br/explore/data, botão "Download",
// "Baixar dados filtrados em formato CSV", sem filtro = todos os 5.570 municípios). O XLSX do
// mesmo portal NÃO é usado: nele, milhares de células viraram datas do Excel (ex.: a
// mortalidade infantil de Floriano em 2026 aparece como 46340, e no CSV como 14.11).
// O CSV não traz o código IBGE: Floriano é encontrado por nome e UF, e a linha precisa ser única.
//
// Farol: o portal só o mostra na página do município (não há arquivo de dados). A leitura de
// cada edição está em dados/ips-farol.json, com a data da consulta e o grupo de comparação.
//
// Publicado com autorização do IPS Brasil: citar a fonte e a edição e trazer link para o IPS Brasil
// (ver FONTE.licenca e IPS_PUBLICADO em src/lib/ips.ts).

import { readFileSync } from "node:fs";

import { z } from "zod";

import { buscarBytes } from "../http.ts";
import type { Fonte, Indicador, Lote, Valor } from "../lote.ts";
import { validarLote } from "../lote.ts";
import { CODIGO_FONTE_IPS, IPS_PUBLICADO } from "../../src/lib/ips.ts";
import {
  COLUNAS_DESCRITIVAS,
  EDICOES,
  ITENS,
  type Edicao,
  type ItemIps,
} from "./ips-brasil-itens.ts";

export const CODIGO_FONTE = CODIGO_FONTE_IPS;

export const BLOQUEIO = IPS_PUBLICADO
  ? null
  : "a publicação do IPS Brasil está desligada (IPS_PUBLICADO em src/lib/ips.ts)";

/** Exportação em CSV de cada edição (id da edição lido no botão de download do portal). */
export const ARQUIVOS: Record<Edicao, string> = {
  "2024":
    "https://ipsbrasil.org.br/explore/data/export?edition_id=c905fb0f-02ee-4ae8-b13f-a9d798d450d4",
  "2025":
    "https://ipsbrasil.org.br/explore/data/export?edition_id=3b719d23-21a1-4330-8f1c-858c17dc22e7",
  "2026":
    "https://ipsbrasil.org.br/explore/data/export?edition_id=8723347c-668a-4ab0-9af8-4b180315bdd8",
};

export const FONTE: Fonte = {
  codigo: CODIGO_FONTE,
  nome: "IPS Brasil (Índice de Progresso Social)",
  orgao: "Imazon, Amazônia 2030, Fundación Avina, Anattá e Social Progress Imperative",
  url: "https://ipsbrasil.org.br/",
  licenca:
    "Dados republicados com autorização do IPS Brasil, mediante citação da fonte e da edição e link para ipsbrasil.org.br; relatórios metodológicos sob CC BY 4.0.",
  periodicidade: "anual",
  descricao:
    "Índice de Progresso Social de Floriano nas edições 2024, 2025 e 2026: índice geral, 3 dimensões, 12 componentes e os indicadores de cada edição, com o farol de desempenho do portal.",
};

// ---------------------------------------------------------------------------------------------
// Extração

const esquemaFarol = z.enum(["forte", "neutro", "fraco", "sem_informacao"]);
const esquemaEdicaoFarol = z.object({
  url: z.url(),
  nota_na_pagina: z.string().regex(/^\d+,\d+$/),
  indice: esquemaFarol,
  dimensoes: z.record(z.string(), esquemaFarol),
  itens: z.record(z.string(), esquemaFarol),
  grupo_de_comparacao: z.array(z.string()).length(50),
});
const esquemaArquivoFarol = z.object({
  consultado_em: z.iso.date(),
  edicoes: z.object({
    "2024": esquemaEdicaoFarol,
    "2025": esquemaEdicaoFarol,
    "2026": esquemaEdicaoFarol,
  }),
});

const esquemaEntrada = z.object({
  edicoes: z.object(
    Object.fromEntries(
      EDICOES.map((e) => [
        e,
        z.object({ url: z.url(), cabecalho: z.array(z.string()), linha: z.array(z.string()) }),
      ]),
    ) as Record<
      Edicao,
      z.ZodObject<{
        url: z.ZodURL;
        cabecalho: z.ZodArray<z.ZodString>;
        linha: z.ZodArray<z.ZodString>;
      }>
    >,
  ),
  farol: esquemaArquivoFarol,
});

export type Entrada = z.infer<typeof esquemaEntrada>;

/** Lê um CSV (RFC 4180: campos entre aspas podem ter vírgulas e aspas duplicadas). */
export function lerCsv(texto: string): string[][] {
  const linhas: string[][] = [];
  let campo = "";
  let linha: string[] = [];
  let aspas = false;
  const t = texto.replace(/^\uFEFF/, "");
  for (let i = 0; i < t.length; i++) {
    const ch = t[i]!;
    if (aspas) {
      if (ch === '"' && t[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (ch === '"') aspas = false;
      else campo += ch;
    } else if (ch === '"') aspas = true;
    else if (ch === ",") {
      linha.push(campo);
      campo = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && t[i + 1] === "\n") i++;
      linha.push(campo);
      linhas.push(linha);
      linha = [];
      campo = "";
    } else campo += ch;
  }
  if (campo !== "" || linha.length) {
    linha.push(campo);
    linhas.push(linha);
  }
  return linhas.filter((l) => l.some((c) => c !== ""));
}

/** Cabeçalho e a única linha de Floriano (PI) de um CSV do portal. */
export function linhaDeFloriano(texto: string): { cabecalho: string[]; linha: string[] } {
  const [cabecalho, ...linhas] = lerCsv(texto);
  if (!cabecalho || cabecalho[0]?.trim() !== "Município" || cabecalho[1]?.trim() !== "UF") {
    throw new Error("CSV do IPS sem as colunas Município e UF no início");
  }
  const achadas = linhas.filter((l) => l[0] === "Floriano" && l[1] === "PI");
  if (achadas.length !== 1) {
    throw new Error(`esperava uma linha de Floriano (PI) no CSV do IPS, achei ${achadas.length}`);
  }
  if (achadas[0]!.length !== cabecalho.length) {
    throw new Error("linha de Floriano com número de colunas diferente do cabeçalho");
  }
  return { cabecalho: cabecalho.map((c) => c.trim()), linha: achadas[0]! };
}

const ARQUIVO_FAROL = new URL("./dados/ips-farol.json", import.meta.url);

export async function extrair(fetchImpl: typeof fetch = fetch): Promise<Entrada> {
  const edicoes = {} as Entrada["edicoes"];
  for (const edicao of EDICOES) {
    const bytes = await buscarBytes(ARQUIVOS[edicao], { fetchImpl });
    edicoes[edicao] = {
      url: ARQUIVOS[edicao],
      ...linhaDeFloriano(new TextDecoder("utf-8").decode(bytes)),
    };
  }
  const farol = esquemaArquivoFarol.parse(JSON.parse(readFileSync(ARQUIVO_FAROL, "utf8")));
  return { edicoes, farol };
}

// ---------------------------------------------------------------------------------------------
// Transformação

const normalizar = (s: string) => s.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");

const LIMITACAO =
  "O IPS Brasil avisa que, devido a mudanças nos indicadores e tratamentos estatísticos, as edições 2024, 2025 e 2026 não são estritamente comparáveis. Cada edição usa dados de anos diferentes, informados no relatório metodológico. O farol compara Floriano com 50 municípios da mesma faixa de PIB per capita, e não diz se o resultado é bom ou ruim em termos absolutos.";

const nomeDoNivel = {
  indice: "índice",
  dimensao: "dimensão",
  componente: "componente",
  indicador: "indicador",
};

function indicadorDoLote(item: ItemIps, ordem: number): Indicador {
  const pai = item.pai ? ITENS.find((i) => i.codigo === item.pai)! : null;
  const nota = item.nivel !== "indicador";
  return {
    codigo: item.codigo,
    eixo: "contexto",
    nome: item.nivel === "indice" ? "Índice de Progresso Social (IPS)" : item.nome,
    descricao: nota
      ? `Nota de 0 a 100 do IPS Brasil para ${item.nivel === "indice" ? "o progresso social do município" : `o ${nomeDoNivel[item.nivel]} "${item.nome}"`}${pai ? `, parte de "${pai.nome}"` : ""}.`
      : `Indicador do IPS Brasil no componente "${pai?.nome ?? ""}", medido em ${item.unidade}.`,
    unidade: item.unidade,
    granularidade: "anual",
    nivel_territorial: "municipio",
    formula: nota
      ? "Calculada pelo IPS Brasil a partir dos indicadores normalizados, com pesos por análise de componentes principais (ver relatório metodológico de cada edição)."
      : "Valor publicado pelo IPS Brasil, sem transformação.",
    como_ler: nota
      ? "Quanto mais perto de 100, maior o progresso social. A nota é relativa aos melhores e piores valores definidos pelo IPS em cada edição."
      : item.maiorMelhor
        ? "Quanto maior, melhor para o progresso social."
        : "Quanto menor, melhor para o progresso social.",
    limitacoes: LIMITACAO,
    casas_decimais: 2,
    ordem,
    ...(item.pai ? { pai_codigo: item.pai } : {}),
  };
}

function lerNumero(texto: string, onde: string): number | null {
  const t = texto.trim();
  if (t === "") return null;
  if (!/^-?\d+(\.\d+)?$/.test(t)) throw new Error(`valor inesperado "${t}" em ${onde}`);
  return Number(t);
}

export function transformar(bruto: unknown): Lote {
  const { edicoes, farol } = esquemaEntrada.parse(bruto);
  const valores: Valor[] = [];
  const usados = new Set<string>();

  for (const edicao of EDICOES) {
    const { cabecalho, linha } = edicoes[edicao];
    const f = farol.edicoes[edicao];
    const farolDoItem = new Map(Object.entries(f.itens).map(([k, v]) => [normalizar(k), v]));

    // Toda coluna do CSV precisa ser conhecida: coluna nova ou renomeada interrompe a carga.
    const esperadas = new Map(
      ITENS.filter((i) => i.colunas[edicao]).map((i) => [i.colunas[edicao]!, i] as const),
    );
    for (const coluna of cabecalho) {
      if (!esperadas.has(coluna) && !COLUNAS_DESCRITIVAS.some((r) => r.test(coluna))) {
        throw new Error(`coluna desconhecida no CSV do IPS ${edicao}: "${coluna}"`);
      }
    }
    for (const coluna of esperadas.keys()) {
      if (!cabecalho.includes(coluna)) {
        throw new Error(`coluna "${coluna}" ausente no CSV do IPS ${edicao}`);
      }
    }

    const nota = lerNumero(linha[cabecalho.indexOf("Índice de Progresso Social")]!, "IPS");
    if (nota === null || nota.toFixed(2).replace(".", ",") !== f.nota_na_pagina) {
      throw new Error(
        `a nota do IPS ${edicao} no CSV (${nota}) não confere com a da página do farol (${f.nota_na_pagina})`,
      );
    }

    for (const [coluna, item] of esperadas) {
      const texto = linha[cabecalho.indexOf(coluna)]!;
      const numero = lerNumero(texto, `${coluna} (${edicao})`);
      const cor =
        item.nivel === "indice"
          ? f.indice
          : item.nivel === "dimensao"
            ? f.dimensoes[item.nome]
            : farolDoItem.get(normalizar(coluna));
      if (!cor) throw new Error(`sem farol para "${coluna}" na edição ${edicao}`);
      const base = `IPS Brasil ${edicao}`;
      const naoConfirmada = item.naoConfirmada?.[edicao];
      let valor: Valor;
      if (naoConfirmada) {
        valor = {
          indicador_codigo: item.codigo,
          territorio_codigo: "2203909",
          periodo: `${edicao}-01-01`,
          valor: null,
          situacao: "indisponivel",
          observacao: `${base}: valor publicado não mostrado porque a unidade não pôde ser confirmada: ${naoConfirmada}.`,
          farol: cor,
        };
      } else if (numero === null) {
        valor = {
          indicador_codigo: item.codigo,
          territorio_codigo: "2203909",
          periodo: `${edicao}-01-01`,
          valor: null,
          situacao: "indisponivel",
          observacao: `${base}: sem valor publicado para Floriano.`,
          farol: cor,
        };
      } else {
        valor = {
          indicador_codigo: item.codigo,
          territorio_codigo: "2203909",
          periodo: `${edicao}-01-01`,
          valor: numero,
          situacao: "ok",
          observacao:
            item.nivel === "indice"
              ? `${base}. Grupo de comparação do farol (50 municípios da mesma faixa de PIB per capita): ${f.grupo_de_comparacao.join(", ")}.`
              : base,
          farol: cor,
        };
      }
      valores.push(valor);
      usados.add(item.codigo);
    }
  }

  const indicadores = ITENS.filter((i) => usados.has(i.codigo)).map((i, n) =>
    indicadorDoLote(i, 400 + n),
  );
  return validarLote({ fonte: FONTE, territorios: [], indicadores, valores });
}
