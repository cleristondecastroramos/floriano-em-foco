// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { criarBancoDeTeste } from "../../src/test/banco-de-teste";
import {
  CODIGO_FONTE,
  FONTE,
  extrair,
  periodoDoAno,
  transformar,
  urlDoAno,
  type Entrada,
} from "../fontes/fnde-siope.ts";

// Indicadores 1.1 e 1.2 de Floriano no serviço OData do SIOPE (2008–2025), lidos em 18/12/2026.
const entrada = JSON.parse(
  readFileSync(join(__dirname, "fixtures", "fnde-siope.json"), "utf8"),
) as Entrada;

const valor = (lote: ReturnType<typeof transformar>, codigo: string, ano: number) =>
  lote.valores.find((v) => v.indicador_codigo === codigo && v.periodo === `${ano}-01-01`);

const NOME_MDE =
  "Percentual de aplicação das receitas de impostos e transferências vinculadas à educação em MDE (mínimo de 25% para estados, DF e municípios)";
const NOME_FUNDEB =
  "Percentual de aplicação do FUNDEB na remuneração dos profissionais da educação (mínimo de 70%)";
const linha = (ano: number, exib: string, nome: string, val: string, extra = {}) => ({
  NUM_ANO: ano,
  NUM_PERI: periodoDoAno(ano),
  COD_MUNI: 220390,
  COD_EXIB: exib,
  NOM_INDI: nome,
  VAL_INDI: val,
  ...extra,
});

describe("FNDE — SIOPE", () => {
  const lote = transformar(entrada);

  it("lê os dois mínimos legais de 2008 a 2025 no eixo educação, com a licença ODbL", () => {
    expect(lote.fonte.codigo).toBe(CODIGO_FONTE);
    expect(FONTE.licenca).toMatch(/ODbL/);
    expect(lote.indicadores.map((i) => [i.codigo, i.eixo])).toEqual([
      ["siope_mde", "educacao"],
      ["siope_fundeb_remuneracao", "educacao"],
    ]);
    expect(lote.valores).toHaveLength(18 * 2);
    expect(lote.valores.every((v) => v.situacao === "ok")).toBe(true);
    expect(valor(lote, "siope_mde", 2024)).toMatchObject({ valor: 26.53 });
    expect(valor(lote, "siope_fundeb_remuneracao", 2024)?.valor).toBe(93.53);
    expect(valor(lote, "siope_mde", 2008)?.observacao).toMatch(
      /^SIOPE, indicador 1\.1, declaração anual de 2008/,
    );
    expect(valor(lote, "siope_fundeb_remuneracao", 2020)?.observacao).toMatch(
      /6º bimestre de 2020 \(ano fechado\).*magistério \(mínimo de 60%\)/,
    );
  });

  it("usa a declaração anual até 2016 e o 6º bimestre depois", () => {
    expect([2008, 2016, 2017, 2025].map(periodoDoAno)).toEqual([1, 1, 6, 6]);
    expect(decodeURIComponent(urlDoAno(2024))).toContain(
      "@Ano_Consulta=2024&@Num_Peri=6&@Sig_UF='PI'&$filter=COD_MUNI eq 220390 and (COD_EXIB eq '1.1' or COD_EXIB eq '1.2')",
    );
  });

  it("só aceita a falta do último ano; ano antigo sem declaração fica indisponível", async () => {
    const respostas: Record<number, unknown[]> = {
      2023: [linha(2023, "1.1", NOME_MDE, "30.25"), linha(2023, "1.2", NOME_FUNDEB, "96.18")],
      2024: [linha(2024, "1.1", NOME_MDE, "26.53")],
    };
    const buscar = async (url: string) => {
      const ano = Number(/@Ano_Consulta=(\d{4})/.exec(url)![1]);
      return { value: respostas[ano] ?? [] };
    };
    const lido = await extrair(buscar, new Date("2026-01-10"));
    expect(Object.keys(lido)).toHaveLength(2024 - 2008 + 1); // 2025 ainda não fechado: fora
    const pequeno = transformar(lido);
    expect(valor(pequeno, "siope_mde", 2010)).toMatchObject({
      valor: null,
      situacao: "indisponivel",
    });
    expect(valor(pequeno, "siope_fundeb_remuneracao", 2024)?.situacao).toBe("indisponivel");
    expect(valor(pequeno, "siope_mde", 2024)?.valor).toBe(26.53);

    respostas[2024] = [linha(2024, "1.1", NOME_MDE, "26.53", { COD_MUNI: 221100 })];
    await expect(extrair(buscar, new Date("2026-01-10"))).rejects.toThrow(
      /outro ano, período ou município/,
    );
  });

  it("para a carga se o indicador mudar de nome ou o valor não for número", () => {
    const outroNome = structuredClone(entrada);
    outroNome["2024"]!.indicadores["1.1"]!.nome = "Percentual de outra coisa";
    expect(() => transformar(outroNome)).toThrow(/2024: o indicador 1\.1 mudou de nome/);
    const negativo = structuredClone(entrada);
    negativo["2024"]!.indicadores["1.2"]!.valor = "-12.5";
    expect(() => transformar(negativo)).toThrow(/"-12.5" do indicador 1\.2 não é um percentual/);
  });

  it("gera um lote aceito pela função real de ingestão, de forma idempotente", async () => {
    const { carregar, db } = await criarBancoDeTeste();
    expect(await carregar(lote)).toMatchObject({ valores_alterados: 36 });
    expect(await carregar(lote)).toMatchObject({ valores_alterados: 0 });
    const { rows } = await db.query<{ valor: string; eixo: string }>(
      `select valor::text, eixo::text from public.v_indicadores_recentes
       where indicador_codigo = 'siope_mde' and territorio_codigo = '2203909'`,
    );
    expect(rows).toEqual([{ valor: "26.17", eixo: "educacao" }]);
  }, 60_000);
});
