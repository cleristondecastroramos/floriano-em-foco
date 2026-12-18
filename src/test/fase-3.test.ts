import { describe, expect, it } from "vitest";

import {
  MAXIMO_COMPARADOS,
  codigosPedidos,
  parametroIndicadores,
  tabelaConjunta,
  tabelaPorArea,
} from "@/lib/comparar";
import { eixos, type IndicadorRecente, type ValorSerie } from "@/lib/indicadores";
import {
  anosDaSerie,
  citacaoSugerida,
  filtrarPorPeriodo,
  intervaloPedido,
} from "@/lib/pagina-indicador";
import {
  PRINCIPAIS_DOS_EIXOS,
  RESUMOS_DOS_EIXOS,
  eixoDoSlug,
  principaisDoTema,
  resumoCalculado,
  slugDoEixo,
} from "@/lib/temas";
import type { ValorNoMunicipio } from "@/types/banco";

const valor = (periodo: string, v: number | null = 1): ValorSerie => ({
  periodo,
  valor: v,
  situacao: v === null ? "suprimido" : "ok",
  observacao: null,
  atualizado_em: "2026-01-01T00:00:00Z",
});

const indicador = (codigo: string, extra: Partial<IndicadorRecente> = {}) =>
  ({
    indicador_codigo: codigo,
    indicador_nome: codigo,
    eixo: "saude",
    fonte_codigo: "cnes",
    situacao: "ok",
    exemplo: false,
    granularidade: "anual",
    atualizado_em: "2026-03-01T12:00:00Z",
    ...extra,
  }) as IndicadorRecente;

describe("temas", () => {
  it("converte tema e endereço nos dois sentidos", () => {
    for (const { id } of eixos) expect(eixoDoSlug(slugDoEixo(id))).toBe(id);
    expect(slugDoEixo("assistencia_social")).toBe("assistencia-social");
    expect(eixoDoSlug("nao-existe")).toBeUndefined();
  });

  it("tem resumo e lista de principais para os nove temas", () => {
    for (const { id } of eixos) {
      expect(RESUMOS_DOS_EIXOS[id].length).toBeGreaterThan(40);
      expect(PRINCIPAIS_DOS_EIXOS[id].length).toBeGreaterThan(0);
    }
  });

  it("principais: só os publicados, na ordem da lista", () => {
    const doTema = [
      indicador("cnes_estabelecimentos_ativos"),
      indicador("cnes_unidades_basicas", { situacao: "suprimido" }),
      indicador("tesouro_despesa_saude_participacao"),
    ];
    expect(principaisDoTema("saude", doTema).map((i) => i.indicador_codigo)).toEqual([
      "cnes_estabelecimentos_ativos",
      "tesouro_despesa_saude_participacao",
    ]);
  });

  it("resumo calculado conta indicadores e fontes e dá a carga mais recente", () => {
    expect(resumoCalculado([])).toBeNull();
    expect(
      resumoCalculado([
        indicador("a"),
        indicador("b", { fonte_codigo: "tesouro", atualizado_em: "2026-05-10T12:00:00Z" }),
      ]),
    ).toBe("2 indicadores de 2 fontes; a atualização mais recente neste site foi em 10/05/2026.");
    expect(resumoCalculado([indicador("a")])).toMatch(/^1 indicador de 1 fonte;/);
  });
});

describe("filtro de período", () => {
  const serie = [
    valor("2015-01-01"),
    valor("2016-01-01"),
    valor("2018-01-01"),
    valor("2020-01-01"),
  ];
  const anos = anosDaSerie(serie);

  it("lê os anos da série", () => expect(anos).toEqual([2015, 2016, 2018, 2020]));

  it("sem pedido, ou pedindo a série inteira, não filtra", () => {
    expect(intervaloPedido(anos, undefined, undefined)).toBeNull();
    expect(intervaloPedido(anos, 2015, 2020)).toBeNull();
    expect(intervaloPedido(anos, 1990, 2099)).toBeNull();
    expect(intervaloPedido([], 2015, undefined)).toBeNull();
  });

  it("limita aos anos da série, troca a ordem e ignora ano não inteiro", () => {
    expect(intervaloPedido(anos, 2016, undefined)).toEqual({ de: 2016, ate: 2020 });
    expect(intervaloPedido(anos, 2019, 2016)).toEqual({ de: 2016, ate: 2019 });
    expect(intervaloPedido(anos, Number.NaN, 2018)).toEqual({ de: 2015, ate: 2018 });
    expect(intervaloPedido(anos, 1990, 2016)).toEqual({ de: 2015, ate: 2016 });
  });

  it("filtra a série no intervalo, inclusive", () => {
    expect(filtrarPorPeriodo(serie, { de: 2016, ate: 2018 }).map((v) => v.periodo)).toEqual([
      "2016-01-01",
      "2018-01-01",
    ]);
    expect(filtrarPorPeriodo(serie, null)).toBe(serie);
  });
});

it("citação sugerida traz produtor, fonte, página do painel e espaço para a data", () => {
  const texto = citacaoSugerida({
    indicador_codigo: "cnes_unidades_basicas",
    indicador_nome: "Unidades básicas de saúde",
    fonte_orgao: "Ministério da Saúde",
    fonte_nome: "CNES",
    fonte_url: "https://cnes.datasus.gov.br",
  });
  expect(texto).toContain("Ministério da Saúde. CNES. Disponível em: https://cnes.datasus.gov.br.");
  expect(texto).toContain("/indicadores/cnes_unidades_basicas");
  expect(texto).toMatch(/Acesso em: \[data da consulta\]\.$/);
});

describe("comparar", () => {
  it("lê os códigos da URL: válidos, sem repetir, no máximo quatro", () => {
    expect(codigosPedidos("a,b,a,B!,c", "d")).toEqual(["a", "b", "c", "d"]);
    expect(codigosPedidos("a,b,c,d", "e")).toHaveLength(MAXIMO_COMPARADOS);
    expect(codigosPedidos(undefined, undefined)).toEqual([]);
    expect(parametroIndicadores([])).toBeUndefined();
    expect(parametroIndicadores(["a", "b"])).toBe("a,b");
  });

  it("tabela conjunta alinha os períodos e marca a falta de dado", () => {
    const linhas = tabelaConjunta(
      [indicador("a"), indicador("b")],
      [[valor("2020-01-01", 5), valor("2021-01-01", 6)], [valor("2021-01-01", null)]],
    );
    expect(linhas?.map((l) => l.periodo)).toEqual(["2021-01-01", "2020-01-01"]);
    expect(linhas?.[0]?.valores[1]?.situacao).toBe("suprimido");
    expect(linhas?.[1]?.valores[1]).toBeUndefined();
  });

  it("sem tabela conjunta quando as granularidades diferem", () => {
    expect(
      tabelaConjunta([indicador("a"), indicador("b", { granularidade: "mensal" })], [[], []]),
    ).toBeNull();
  });

  it("por área: só indicadores com valor por área; urbana, rural e bairros em ordem", () => {
    const v = (codigo: string, territorio: string, nome: string, nivel: string) =>
      ({
        indicador_codigo: codigo,
        territorio_codigo: territorio,
        territorio_nome: nome,
        territorio_nivel: nivel,
        periodo: "2022-01-01",
        valor: 1,
        situacao: "ok",
      }) as ValorNoMunicipio;
    const { codigos, linhas } = tabelaPorArea(
      ["a", "b", "c"],
      [
        v("a", "2203909002", "Centro", "bairro"),
        v("a", "2203909_rural", "Área rural", "situacao"),
        v("c", "2203909_urbana", "Área urbana", "situacao"),
        v("c", "2203909001", "Alto da Cruz", "bairro"),
      ],
    );
    expect(codigos).toEqual(["a", "c"]);
    expect(linhas.map((l) => l.territorio_nome)).toEqual([
      "Área urbana",
      "Área rural",
      "Alto da Cruz",
      "Centro",
    ]);
    expect(linhas[0]?.valores[0]).toBeUndefined();
    expect(linhas[0]?.valores[1]?.indicador_codigo).toBe("c");
  });
});
