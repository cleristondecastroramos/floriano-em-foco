// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { criarBancoDeTeste } from "../../src/test/banco-de-teste";
import {
  ARQUIVOS,
  CODIGO_FONTE,
  CONSULTAS,
  INDICADORES,
  filtrarCsv,
  lerNumeroCsv,
  transformar,
  urlDaConsulta,
  type Entrada,
} from "../fontes/ibge-censo-2022.ts";

// Saída real de extrair(), gravada em 17/12/2026: linhas de Floriano dos arquivos do IBGE
// por bairro (só as colunas usadas) e as respostas do SIDRA.
const entrada = JSON.parse(
  readFileSync(join(__dirname, "fixtures", "ibge-censo-2022.json"), "utf8"),
) as Entrada;
const copia = () => structuredClone(entrada);

const valor = (lote: ReturnType<typeof transformar>, indicador: string, territorio: string) =>
  lote.valores.find((v) => v.indicador_codigo === indicador && v.territorio_codigo === territorio);

describe("IBGE — Censo 2022 por bairro e por situação", () => {
  const lote = transformar(entrada);

  it("registra os 40 bairros e as áreas urbana e rural ligados ao município", () => {
    expect(lote.fonte.codigo).toBe(CODIGO_FONTE);
    const bairros = lote.territorios.filter((t) => t.nivel === "bairro");
    expect(bairros).toHaveLength(40);
    expect(bairros.every((t) => t.pai_codigo === "2203909" && t.ano_malha === 2022)).toBe(true);
    expect(bairros.find((t) => t.codigo === "2203909005")?.nome).toBe("Sambaíba Nova");
    expect(lote.territorios.filter((t) => t.nivel === "situacao").map((t) => t.codigo)).toEqual([
      "2203909_urbana",
      "2203909_rural",
    ]);
  });

  it("publica os números oficiais do SIDRA para o município e as áreas", () => {
    expect(valor(lote, "censo_populacao", "2203909")?.valor).toBe(62036);
    expect(valor(lote, "censo_populacao", "2203909_urbana")?.valor).toBe(55966);
    expect(valor(lote, "censo_populacao", "2203909_rural")?.valor).toBe(6070);
    expect(valor(lote, "censo_alfabetizacao_15_mais", "2203909_rural")?.valor).toBe(72.71);
    expect(valor(lote, "censo_idade_mediana", "2203909")?.valor).toBe(34);
    // (coletado no domicílio + caçamba) ÷ total, tabela 10099: (18.495 + 191) ÷ 20.941.
    expect(valor(lote, "censo_lixo_coletado", "2203909")?.valor).toBeCloseTo(89.2317, 4);
    expect(valor(lote, "censo_agua_rede_geral", "2203909_urbana")?.valor).toBeCloseTo(
      (100 * 18023) / 18949,
      4,
    );
    expect(valor(lote, "censo_rendimento_mediano_responsavel", "2203909")?.valor).toBe(1212);
    expect(valor(lote, "censo_populacao", "2203909")?.observacao).toBe("IBGE, SIDRA, tabela 9923");
  });

  it("calcula os indicadores por bairro a partir das variáveis do dicionário", () => {
    expect(valor(lote, "censo_populacao", "2203909001")?.valor).toBe(2904);
    expect(valor(lote, "censo_domicilios", "2203909001")?.valor).toBe(1077);
    expect(valor(lote, "censo_moradores_por_domicilio", "2203909001")?.valor).toBeCloseTo(
      2899 / 1077,
      4,
    );
    expect(valor(lote, "censo_rendimento_medio_responsavel", "2203909001")).toMatchObject({
      valor: 3328.03,
      observacao: "IBGE, agregados por bairros (rendimento do responsável, arquivo de 08/05/2026)",
    });
  });

  it("soma dos bairros fica abaixo da área urbana (3 setores urbanos sem bairro)", () => {
    const soma = lote.valores
      .filter(
        (v) =>
          v.indicador_codigo === "censo_populacao" && /^2203909\d{3}$/.test(v.territorio_codigo),
      )
      .reduce((s, v) => s + v.valor!, 0);
    expect(soma).toBe(54610);
    expect(soma).toBeLessThan(valor(lote, "censo_populacao", "2203909_urbana")!.valor!);
  });

  it("tem um valor por indicador e território, sem rendimento nem mediana onde não existem", () => {
    // 11 indicadores × 40 bairros + 10 × 3 (município e áreas) + 2 rendimentos do município.
    expect(lote.valores).toHaveLength(11 * 40 + 10 * 3 + 2);
    expect(valor(lote, "censo_rendimento_medio_responsavel", "2203909_urbana")).toBeUndefined();
    expect(valor(lote, "censo_idade_mediana", "2203909001")).toBeUndefined();
    expect(lote.valores.every((v) => v.situacao === "ok" && v.periodo === "2022-01-01")).toBe(true);
    expect(lote.indicadores.map((i) => i.codigo)).toEqual(INDICADORES.map((i) => i.codigo));
  });

  it("marca sigilo do IBGE como suprimido e propaga para os indicadores calculados", () => {
    const e = copia();
    e.arquivos.domicilio2.linhas[0]!["V00111"] = "X";
    const bairro = e.arquivos.domicilio2.linhas[0]!["CD_BAIRRO"]!;
    expect(valor(transformar(e), "censo_agua_rede_geral", bairro)).toMatchObject({
      valor: null,
      situacao: "suprimido",
    });
    expect(lerNumeroCsv("X", "teste")).toMatchObject({ valor: null, situacao: "suprimido" });
    expect(lerNumeroCsv("2,5", "teste")).toMatchObject({ valor: 2.5, situacao: "ok" });
    expect(() => lerNumeroCsv("-", "teste")).toThrow(/inesperado/);
  });

  it("recusa arquivo sem os mesmos 40 bairros", () => {
    const e = copia();
    e.arquivos.demografia.linhas.pop();
    expect(() => transformar(e)).toThrow(/demografia não traz os mesmos bairros/);
  });

  it("recusa resposta do SIDRA sem uma categoria esperada", () => {
    const e = copia();
    e.sidra.agua = e.sidra.agua.map((v) => ({
      ...v,
      resultados: v.resultados.filter(
        (r) => !r.classificacoes.some((c) => Object.keys(c.categoria)[0] === "31471"),
      ),
    }));
    expect(() => transformar(e)).toThrow(/o SIDRA não trouxe/);
  });

  it("filtra o CSV do IBGE por Floriano e recusa coluna ausente ou linha deslocada", () => {
    const csv =
      '"CD_BAIRRO";"NM_BAIRRO";"V1"\n"1100015001";"Centro";"10"\n"2203909001";"Centro";"7"\n';
    expect(filtrarCsv(csv, "CD_BAIRRO", ["V1"])).toEqual([{ CD_BAIRRO: "2203909001", V1: "7" }]);
    expect(() => filtrarCsv(csv, "CD_BAIRRO", ["V2"])).toThrow(/coluna V2 ausente/);
    expect(() =>
      filtrarCsv(`${csv}"2203909002";"Nome; com ponto e vírgula";"3"\n`, "CD_BAIRRO", ["V1"]),
    ).toThrow(/colunas a mais/);
  });

  it("usa os endereços confirmados do IBGE", () => {
    expect(ARQUIVOS.basico.url).toMatch(/Agregados_por_bairros_basico_BR_20260520\.zip$/);
    expect(urlDaConsulta(CONSULTAS.populacao)).toBe(
      "https://servicodados.ibge.gov.br/api/v3/agregados/9923/periodos/2022/variaveis/93" +
        "?localidades=N6[2203909]&classificacao=1[all]",
    );
  });

  it("gera um lote aceito pela função real de ingestão, de forma idempotente", async () => {
    const { carregar, db } = await criarBancoDeTeste();
    const total = lote.valores.length;
    expect(await carregar(lote)).toMatchObject({
      valores_recebidos: total,
      valores_alterados: total,
    });
    expect(await carregar(lote)).toMatchObject({ valores_alterados: 0 });
    // Os cartões do município (filtrados por 2203909) só veem o valor do município.
    const { rows } = await db.query<{ valor: string }>(
      `select valor::text from public.v_indicadores_recentes
       where indicador_codigo = 'censo_populacao' and territorio_codigo = '2203909'`,
    );
    expect(rows).toEqual([{ valor: "62036" }]);
  }, 60_000);
});
