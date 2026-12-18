// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";

import { criarBancoDeTeste } from "../../src/test/banco-de-teste";
import { ErroHttp } from "../http.ts";
import {
  CODIGO_FONTE,
  FONTE,
  arquivoDoPiaui,
  dividirLinha,
  extrair,
  lerEleicao,
  transformar,
  urlDoAno,
  type Entrada,
} from "../fontes/tse-eleicoes.ts";
import { abrirZipRemoto } from "../zip-remoto.ts";
import { servidorDeFaixas } from "./servidor-de-faixas.ts";

// 1º turno de Floriano nos arquivos reais do TSE (1994–2026), extraído em 18/12/2026.
const entrada = JSON.parse(
  readFileSync(join(__dirname, "fixtures", "tse-eleicoes.json"), "utf8"),
) as Entrada;

const CABECALHO =
  '"ANO_ELEICAO";"CD_TIPO_ELEICAO";"NR_TURNO";"DT_ELEICAO";"SG_UF";"CD_MUNICIPIO";"NM_MUNICIPIO";"NR_ZONA";"CD_CARGO";"DS_CARGO";"ST_VOTO_EM_TRANSITO";"QT_APTOS";"QT_COMPARECIMENTO";"QT_ABSTENCOES"';
/** CSV em Latin 1, como o do TSE. */
const csv = (linhas: string[]) =>
  Uint8Array.from([CABECALHO, ...linhas].join("\r\n") + "\r\n", (c) => c.charCodeAt(0));
const linha = (
  ano: number,
  zona: string,
  cargo: string,
  aptos: number,
  comp: number,
  outros = {},
) => {
  const c = { tipo: "2", turno: "1", mun: "10774", nome: "FLORIANO", transito: "N", ...outros };
  return `${ano};${c.tipo};${c.turno};"06/10/${ano}";"PI";"${c.mun}";"${c.nome}";${zona};${cargo};"Cargo; com ponto e vírgula";"${c.transito}";${aptos};${comp};${aptos - comp}`;
};
const ARQUIVO_2024 = csv([
  linha(2024, "9", "11", 30000, 25000),
  linha(2024, "61", "11", 10000, 7000),
  linha(2024, "9", "13", 30000, 25000), // vereador: fora
  linha(2024, "9", "11", 30000, 29000, { turno: "2" }), // 2º turno: fora
  linha(2024, "9", "11", 500, 100, { transito: "S" }), // voto em trânsito: fora
  linha(2024, "9", "11", 900, 800, { tipo: "1" }), // eleição suplementar: fora
  linha(2024, "1", "11", 5000, 4000, { mun: "12190", nome: "TERESINA" }),
]);

const valor = (lote: ReturnType<typeof transformar>, codigo: string, ano: number) =>
  lote.valores.find((v) => v.indicador_codigo === codigo && v.periodo === `${ano}-01-01`);

describe("TSE — eleitores aptos e abstenção", () => {
  const lote = transformar(entrada);

  it("lê as 17 eleições de 1994 a 2026 no eixo participação", () => {
    expect(lote.fonte.codigo).toBe(CODIGO_FONTE);
    expect(FONTE.licenca).toMatch(/Creative Commons Atribuição/);
    expect(
      lote.indicadores.every((i) => i.eixo === "participacao" && i.granularidade === "bienal"),
    ).toBe(true);
    expect(lote.valores).toHaveLength(17 * 2);
    expect(valor(lote, "tse_eleitores_aptos", 2024)).toMatchObject({
      valor: 44600,
      observacao:
        "Eleições municipais de 2024, 1º turno (06/10/2024), votação para prefeito; zona 9. TSE, arquivo detalhe_votacao_munzona_2024_PI.csv.",
    });
    expect(valor(lote, "tse_abstencao", 2024)?.valor).toBe(18.44);
    expect(valor(lote, "tse_eleitores_aptos", 2026)?.valor).toBe(44923);
    // Duas zonas somadas, e 1994 sem zona registrada.
    expect(valor(lote, "tse_eleitores_aptos", 2016)?.valor).toBe(42006);
    expect(valor(lote, "tse_abstencao", 2016)?.observacao).toMatch(/prefeito; zonas 9 e 61\./);
    expect(valor(lote, "tse_abstencao", 1994)?.observacao).toMatch(/governador\. TSE/);
  });

  it("soma as zonas do 1º turno, só da eleição ordinária e sem voto em trânsito", () => {
    const eleicao = lerEleicao(ARQUIVO_2024, "x.csv", 2024)!;
    expect(eleicao).toEqual({
      arquivo: "x.csv",
      tipo: "municipal",
      data: "06/10/2024",
      zonas: [
        { zona: "9", aptos: 30000, comparecimento: 25000, abstencoes: 5000 },
        { zona: "61", aptos: 10000, comparecimento: 7000, abstencoes: 3000 },
      ],
    });
    const pequeno = transformar({ "2024": eleicao });
    expect(valor(pequeno, "tse_eleitores_aptos", 2024)?.valor).toBe(40000);
    expect(valor(pequeno, "tse_abstencao", 2024)?.valor).toBe(20);
  });

  it("divide o CSV respeitando aspas", () => {
    expect(dividirLinha('2024;"a;b";"diz ""oi""";')).toEqual(["2024", "a;b", 'diz "oi"', ""]);
  });

  it("recusa sem dado (-1, -3), zona repetida e contas que não fecham", () => {
    expect(() => lerEleicao(csv([linha(2024, "9", "11", -1, 0)]), "x.csv", 2024)).toThrow(
      /quantidade "-1"/,
    );
    expect(() =>
      lerEleicao(
        csv([linha(2024, "9", "11", 10, 5), linha(2024, "9", "11", 10, 5)]),
        "x.csv",
        2024,
      ),
    ).toThrow(/zona 9 repetida/);
    expect(() =>
      lerEleicao(csv([linha(2024, "9", "11", 10, 5, { nome: "OUTRO" })]), "x.csv", 2024),
    ).toThrow(/não é Floriano/);
    const errada = structuredClone(entrada);
    errada["2022"]!.zonas[0]!.abstencoes += 1;
    expect(() => transformar(errada)).toThrow(
      /2022_PI.csv, zona 9: comparecimento \+ abstenções ≠ aptos/,
    );
  });

  it("aceita que a eleição do ano corrente ainda não exista, mas não uma antiga", async () => {
    const zips: Record<string, Uint8Array> = {
      [urlDoAno(2024)]: zipSync({
        [arquivoDoPiaui(2024)]: ARQUIVO_2024,
        "leiame.pdf": strToU8("x"),
      }),
    };
    const abrir = async (url: string) => {
      if (!zips[url]) throw new ErroHttp("não encontrado", 404);
      return abrirZipRemoto(url, { fetchImpl: servidorDeFaixas(zips[url]) });
    };
    // Em 2026, sem o zip de 2026: tudo bem; mas faltam os de 1994 a 2022.
    await expect(extrair(abrir, new Date("2026-05-01"))).rejects.toThrow(
      /1994_PI.csv: sem o 1º turno/,
    );
    for (let ano = 1994; ano <= 2022; ano += 2) {
      zips[urlDoAno(ano)] = zipSync({
        [arquivoDoPiaui(ano)]: csv([linha(ano, "9", "3", 100, 80)]),
      });
    }
    const lido = await extrair(abrir, new Date("2027-03-01"));
    expect(Object.keys(lido)).toHaveLength(16);
    expect(lido["2024"]?.zonas).toHaveLength(2);
    expect(lido["2022"]?.tipo).toBe("geral");
    // O zip de 2026 existe, mas ainda sem a eleição: também tudo bem.
    zips[urlDoAno(2026)] = zipSync({ [arquivoDoPiaui(2026)]: csv([]) });
    expect(Object.keys(await extrair(abrir, new Date("2026-08-01")))).toHaveLength(16);
  });

  it("gera um lote aceito pela função real de ingestão, de forma idempotente", async () => {
    const { carregar, db } = await criarBancoDeTeste();
    expect(await carregar(lote)).toMatchObject({ valores_alterados: 34 });
    expect(await carregar(lote)).toMatchObject({ valores_alterados: 0 });
    const { rows } = await db.query<{ valor: string; eixo: string }>(
      `select valor::text, eixo::text from public.v_indicadores_recentes
       where indicador_codigo = 'tse_abstencao' and territorio_codigo = '2203909'`,
    );
    expect(rows).toEqual([{ valor: "18.33", eixo: "participacao" }]);
  }, 60_000);
});
