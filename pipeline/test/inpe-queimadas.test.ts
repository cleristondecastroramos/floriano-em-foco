// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";

import { criarBancoDeTeste } from "../../src/test/banco-de-teste";
import { ErroHttp } from "../http.ts";
import {
  ANO_INICIAL,
  CODIGO_FONTE,
  COLUNAS,
  FONTE,
  contarFocos,
  extrair,
  transformar,
  urlDoBrasil,
  urlDoEstado,
  type Entrada,
} from "../fontes/inpe-queimadas.ts";

// Contagem de focos de Floriano nos arquivos anuais reais do satélite de referência
// (2003 a 2024 do arquivo do Piauí; 2025 do arquivo do Brasil), extraída em 18/12/2026.
const entrada = JSON.parse(
  readFileSync(join(__dirname, "fixtures", "inpe-queimadas.json"), "utf8"),
) as Entrada;

const cabecalho = COLUNAS.join(",");
const foco = (municipio: string, estado = "PIAUÍ") =>
  ` 1,abc,  -6.77, -43.02,2024-08-01 16:52:00,Brasil,${estado},${municipio},Caatinga`;
const zipCom = (linhas: string[], nome = "focos.csv") =>
  zipSync({ [nome]: strToU8([cabecalho, ...linhas].join("\n") + "\n") });

describe("INPE — focos de queimada", () => {
  const lote = transformar(entrada);

  it("lê a série de 2003 a 2025 no eixo meio ambiente", () => {
    expect(lote.fonte.codigo).toBe(CODIGO_FONTE);
    expect(lote.indicadores).toMatchObject([
      { codigo: "inpe_focos_queimada", eixo: "meio_ambiente", unidade: "focos" },
    ]);
    expect(lote.valores).toHaveLength(23);
    expect(lote.valores[0]).toMatchObject({ periodo: "2003-01-01", valor: 235, situacao: "ok" });
    const doAno = (ano: number) => lote.valores.find((v) => v.periodo === `${ano}-01-01`);
    expect(doAno(2018)?.valor).toBe(528);
    expect(doAno(2024)?.valor).toBe(350);
    expect(doAno(2025)).toMatchObject({
      valor: 275,
      observacao: "Satélite de referência do INPE, arquivo focos_br_ref_2025.zip.",
    });
  });

  it("cita o INPE no formato pedido pelas perguntas frequentes", () => {
    expect(FONTE.licenca).toContain("INPE. Banco de Dados de Queimadas");
  });

  it("conta só Floriano no Piauí, sem diferença de maiúsculas ou espaços", () => {
    const zip = zipCom([
      foco("FLORIANO"),
      foco(" Floriano "),
      foco("FLORIANO", "MARANHÃO"),
      foco("FLORIANÓPOLIS", "SANTA CATARINA"),
      foco("AMARANTE"),
      "",
    ]);
    expect(contarFocos(zip, "teste")).toBe(2);
    // Ano sem foco em Floriano é zero de verdade, desde que o arquivo tenha focos do Piauí.
    expect(contarFocos(zipCom([foco("AMARANTE")]), "teste")).toBe(0);
  });

  it("recusa arquivo com outro formato", () => {
    const outro = zipSync({ "x.csv": strToU8("lat,lon,municipio\n1,2,FLORIANO\n") });
    expect(() => contarFocos(outro, "teste")).toThrow(/colunas inesperadas/);
    expect(() => contarFocos(zipCom([`${foco("FLORIANO")},extra`]), "teste")).toThrow(/campos/);
    expect(() => contarFocos(zipCom([foco("TERESINA", "CEARÁ")]), "teste")).toThrow(/Piauí/);
    expect(() => contarFocos(zipSync({ "a.txt": strToU8("") }), "teste")).toThrow(/\.csv/);
  });

  it("usa o arquivo do Piauí, cai no do Brasil e para no último ano publicado", async () => {
    const pedidos: string[] = [];
    // Arquivo do Piauí até 2024; do Brasil só 2025; 2026 ainda não publicado.
    const baixar = async (url: string) => {
      pedidos.push(url);
      const ano = Number(url.match(/(\d{4})\.zip$/)![1]);
      const existe = url.includes("/PI/") ? ano <= 2024 : ano === 2025;
      if (!existe) throw new ErroHttp("404", 404);
      return zipCom([foco("FLORIANO"), foco("FLORIANO")]);
    };
    const lido = await extrair(baixar, new Date("2027-03-01T12:00:00"));
    expect(Object.keys(lido.anos)).toHaveLength(2025 - ANO_INICIAL + 1);
    expect(lido.anos["2025"]).toEqual({ url: urlDoBrasil(2025), focos: 2 });
    expect(lido.anos["2024"]).toEqual({ url: urlDoEstado(2024), focos: 2 });
    expect(pedidos.slice(-2)).toEqual([urlDoEstado(2026), urlDoBrasil(2026)]);
  });

  it("acusa ano antigo que sumiu e repassa outros erros de rede", async () => {
    const semAno = async (url: string) => {
      if (url.endsWith("2010.zip")) throw new ErroHttp("404", 404);
      return zipCom([foco("FLORIANO")]);
    };
    await expect(extrair(semAno, new Date("2026-06-01T12:00:00"))).rejects.toThrow(/2010/);
    const foraDoAr = async () => {
      throw new ErroHttp("503", 503);
    };
    await expect(extrair(foraDoAr, new Date("2026-06-01T12:00:00"))).rejects.toThrow(/503/);
  });

  it("gera um lote aceito pela função real de ingestão, de forma idempotente", async () => {
    const { carregar, db } = await criarBancoDeTeste();
    expect(await carregar(lote)).toMatchObject({ valores_alterados: 23 });
    expect(await carregar(lote)).toMatchObject({ valores_alterados: 0 });
    const { rows } = await db.query<{ valor: string; eixo: string; periodo: string }>(
      `select valor::text, eixo::text, periodo::text from public.v_indicadores_recentes
       where indicador_codigo = 'inpe_focos_queimada' and territorio_codigo = '2203909'`,
    );
    expect(rows).toEqual([{ valor: "275", eixo: "meio_ambiente", periodo: "2025-01-01" }]);
  }, 60_000);
});
