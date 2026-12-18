import { describe, expect, it } from "vitest";

import {
  DESTAQUES,
  PERGUNTAS,
  buscarIndicadores,
  contarPorEixo,
  destaquesDisponiveis,
  perguntasDisponiveis,
} from "@/lib/inicio";
import type { IndicadorRecente } from "@/lib/indicadores";

const indicador = (
  codigo: string,
  nome: string,
  eixo: IndicadorRecente["eixo"],
  extra: Partial<IndicadorRecente> = {},
) =>
  ({
    indicador_codigo: codigo,
    indicador_nome: nome,
    eixo,
    descricao: "",
    unidade: "pessoas",
    situacao: "ok",
    valor: 1,
    exemplo: false,
    ...extra,
  }) as IndicadorRecente;

const lista = [
  indicador("inep_matriculas_educacao_basica", "Matrículas na educação básica", "educacao"),
  indicador("inep_escolas_educacao_basica", "Escolas da educação básica", "educacao"),
  indicador("mds_bolsa_familia_familias", "Famílias no Bolsa Família", "assistencia_social", {
    descricao: "Famílias que receberam o benefício no mês.",
  }),
  indicador("populacao_estimada", "População estimada", "contexto"),
  indicador("cnes_unidades_basicas", "Unidades básicas de saúde", "saude", {
    situacao: "suprimido",
    valor: null,
  }),
  indicador("sinisa_agua_populacao_atendida", "População atendida com água", "saneamento", {
    descricao: "Parte da população que recebe água da rede.",
    unidade: "%",
  }),
];

describe("página inicial", () => {
  it("tem no máximo seis destaques, um por tema", () => {
    expect(DESTAQUES.length).toBeGreaterThanOrEqual(4);
    expect(DESTAQUES.length).toBeLessThanOrEqual(6);
    expect(new Set(DESTAQUES.map((d) => d.eixo)).size).toBe(DESTAQUES.length);
  });

  it("mostra só destaques existentes, com valor publicado e não fictícios", () => {
    const comExemplo = [
      ...lista,
      indicador("ibge_cempre_pessoal_ocupado", "Pessoal ocupado", "economia", { exemplo: true }),
    ];
    expect(destaquesDisponiveis(comExemplo).map((i) => i.indicador_codigo)).toEqual([
      "populacao_estimada",
      "inep_matriculas_educacao_basica",
      "mds_bolsa_familia_familias",
    ]);
  });

  it("só mostra a pergunta quando todos os indicadores dela existem", () => {
    const perguntas = perguntasDisponiveis(lista);
    expect(perguntas[0]).toMatchObject({ pergunta: "Quantas escolas e matrículas tem Floriano?" });
    expect(perguntas[0]?.indicadores.map((i) => i.indicador_codigo)).toEqual([
      "inep_escolas_educacao_basica",
      "inep_matriculas_educacao_basica",
    ]);
    expect(perguntas.some((p) => p.pergunta.includes("Ideb"))).toBe(false);
    expect(PERGUNTAS.every((p) => p.pergunta.endsWith("?"))).toBe(true);
  });

  it("conta os indicadores de cada tema, inclusive os vazios", () => {
    const contagem = contarPorEixo(lista);
    expect(contagem.educacao).toBe(2);
    expect(contagem.meio_ambiente).toBe(0);
    expect(Object.keys(contagem)).toHaveLength(9);
  });
});

describe("busca de indicadores", () => {
  const nomes = (termo: string) => buscarIndicadores(lista, termo).map((i) => i.indicador_nome);

  it("ignora acentos e maiúsculas", () => {
    expect(nomes("MATRICULAS")).toEqual(["Matrículas na educação básica"]);
    expect(nomes("familia")).toEqual(["Famílias no Bolsa Família"]);
  });

  it("exige todas as palavras e põe primeiro quem as tem no nome", () => {
    expect(nomes("educação básica")).toEqual([
      "Escolas da educação básica",
      "Matrículas na educação básica",
    ]);
    // "água" está no nome; "rede" só na descrição.
    expect(nomes("água rede")).toEqual(["População atendida com água"]);
    expect(nomes("população")).toEqual(["População atendida com água", "População estimada"]);
  });

  it("também procura na descrição e no nome do tema", () => {
    expect(nomes("benefício")).toEqual(["Famílias no Bolsa Família"]);
    expect(nomes("saneamento")).toEqual(["População atendida com água"]);
  });

  it("não busca com menos de duas letras", () => {
    expect(nomes("a")).toEqual([]);
    expect(nomes("  ")).toEqual([]);
  });
});
