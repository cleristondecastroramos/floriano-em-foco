// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { IPS_PUBLICADO } from "../../src/lib/ips.ts";
import { criarBancoDeTeste } from "../../src/test/banco-de-teste";
import { fontes } from "../executar.ts";
import { ITENS } from "../fontes/ips-brasil-itens.ts";
import {
  BLOQUEIO,
  CODIGO_FONTE,
  FONTE,
  lerCsv,
  linhaDeFloriano,
  transformar,
  type Entrada,
} from "../fontes/ips-brasil.ts";

// Saída real de extrair(): cabeçalho e linha de Floriano (PI) dos CSVs do portal, baixados em
// 17/12/2026, e a leitura do farol gravada em pipeline/fontes/dados/ips-farol.json.
const { edicoes } = JSON.parse(
  readFileSync(join(__dirname, "fixtures", "ips-brasil.json"), "utf8"),
) as Pick<Entrada, "edicoes">;
const farol = JSON.parse(
  readFileSync(join(__dirname, "..", "fontes", "dados", "ips-farol.json"), "utf8"),
) as Entrada["farol"];
const entrada = (): Entrada => structuredClone({ edicoes, farol });

const valor = (lote: ReturnType<typeof transformar>, indicador: string, ano: string) =>
  lote.valores.find((v) => v.indicador_codigo === indicador && v.periodo === `${ano}-01-01`);

describe("IPS Brasil", () => {
  const lote = transformar(entrada());

  it("está liberado, com a licença e a condição de citação registradas na fonte", () => {
    expect(IPS_PUBLICADO).toBe(true);
    expect(BLOQUEIO).toBeNull();
    expect(fontes.find((f) => f.CODIGO_FONTE === CODIGO_FONTE)?.BLOQUEIO).toBeNull();
    expect(FONTE.licenca).toMatch(/citação da fonte e da edição e link para ipsbrasil\.org\.br/);
  });

  it("traz o índice, as 3 dimensões e os 12 componentes de cada edição, com a nota da página", () => {
    expect(lote.fonte.codigo).toBe("ips_brasil");
    expect(valor(lote, "ips_indice", "2024")?.valor).toBe(61.85);
    expect(valor(lote, "ips_indice", "2025")?.valor).toBe(60.93);
    expect(valor(lote, "ips_indice", "2026")?.valor).toBe(60.75);
    for (const ano of ["2024", "2025", "2026"]) {
      const notas = lote.valores.filter(
        (v) =>
          v.periodo === `${ano}-01-01` &&
          ITENS.find((i) => i.codigo === v.indicador_codigo)?.nivel !== "indicador",
      );
      expect(notas).toHaveLength(16);
      expect(notas.every((v) => v.situacao === "ok" && v.valor! >= 0 && v.valor! <= 100)).toBe(
        true,
      );
    }
    expect(lote.valores).toHaveLength(215);
  });

  it("monta a hierarquia índice → dimensão → componente → indicador", () => {
    const pai = (codigo: string) => lote.indicadores.find((i) => i.codigo === codigo)?.pai_codigo;
    expect(pai("ips_indice")).toBeUndefined();
    expect(pai("ips_dimensao_oportunidades")).toBe("ips_indice");
    expect(pai("ips_componente_inclusao")).toBe("ips_dimensao_oportunidades");
    expect(pai("ips_paridade_genero_camara")).toBe("ips_componente_inclusao");
    expect(lote.indicadores.every((i) => i.eixo === "contexto")).toBe(true);
  });

  it("usa o valor do CSV (não o XLSX corrompido) e o farol oficial de cada edição", () => {
    expect(valor(lote, "ips_mortalidade_ate_5_anos", "2026")).toMatchObject({ valor: 14.11 });
    expect(valor(lote, "ips_indice", "2024")?.farol).toBe("forte");
    expect(valor(lote, "ips_indice", "2026")?.farol).toBe("neutro");
    expect(valor(lote, "ips_dimensao_fundamentos", "2026")?.farol).toBe("forte");
    expect(valor(lote, "ips_vulnerabilidade_climatica", "2026")?.farol).toBe("forte");
    expect(lote.valores.every((v) => v.farol !== undefined)).toBe(true);
  });

  it("cita a edição e lista o grupo de comparação do farol", () => {
    const indice = valor(lote, "ips_indice", "2026")!;
    expect(indice.observacao).toMatch(/^IPS Brasil 2026\. Grupo de comparação/);
    expect(indice.observacao).toContain("Floriano (PI)");
    expect(valor(lote, "ips_homicidios", "2025")?.observacao).toBe("IPS Brasil 2025");
    expect(lote.indicadores[0]?.limitacoes).toMatch(/não são estritamente comparáveis/);
  });

  it("separa indicadores que mudaram de medida e os que só existem em algumas edições", () => {
    expect(valor(lote, "ips_enem_media", "2024")?.valor).toBeTypeOf("number");
    expect(valor(lote, "ips_enem_media", "2025")).toBeUndefined();
    expect(valor(lote, "ips_enem_mediana", "2026")?.valor).toBeTypeOf("number");
    expect(valor(lote, "ips_trabalho_infantil", "2024")).toBeDefined();
    expect(valor(lote, "ips_trabalho_infantil", "2026")).toBeUndefined();
    expect(valor(lote, "ips_vulnerabilidade_cadunico", "2024")).toBeUndefined();
  });

  it("não mostra valor cuja unidade não confere com o relatório", () => {
    for (const [codigo, ano, publicado] of [
      ["ips_resposta_processos_familiares", "2026", "52.06"],
      ["ips_congestionamento_processos", "2026", "114.49"],
      ["ips_mortalidade_15_50", "2024", "2.84"],
    ] as const) {
      const v = valor(lote, codigo, ano)!;
      expect(v).toMatchObject({ valor: null, situacao: "indisponivel" });
      expect(v.observacao).toMatch(/unidade não pôde ser confirmada/);
      expect(v.observacao).not.toContain(publicado);
    }
    expect(valor(lote, "ips_mortalidade_15_50", "2026")?.situacao).toBe("ok");
  });

  it("recusa coluna nova ou renomeada e nota diferente da página do farol", () => {
    const e1 = entrada();
    e1.edicoes["2026"].cabecalho[20] = "Indicador Novo";
    expect(() => transformar(e1)).toThrow(/coluna desconhecida.*Indicador Novo/);
    const e2 = entrada();
    e2.farol.edicoes["2025"].nota_na_pagina = "61,00";
    expect(() => transformar(e2)).toThrow(/não confere com a da página/);
  });

  it("acha uma única linha de Floriano (PI) no CSV, com aspas e BOM", () => {
    const csv =
      '\uFEFFMunicípio,UF,Índice de Progresso Social\nFloriano,PI,60.75\nFloriano,SC,1\n"Pau D\'Arco, do",PI,2\n';
    expect(lerCsv(csv)[3]).toEqual(["Pau D'Arco, do", "PI", "2"]);
    expect(linhaDeFloriano(csv).linha).toEqual(["Floriano", "PI", "60.75"]);
    expect(() => linhaDeFloriano(csv + "Floriano,PI,1\n")).toThrow(/achei 2/);
  });

  it("gera um lote aceito pela função real de ingestão, de forma idempotente", async () => {
    const { carregar, db } = await criarBancoDeTeste();
    expect(await carregar(lote)).toMatchObject({ valores_recebidos: 215, valores_alterados: 215 });
    expect(await carregar(lote)).toMatchObject({ valores_alterados: 0 });
    const { rows } = await db.query<{ valor: string; farol: string }>(
      `select valor::text, farol::text from public.v_indicadores_recentes
       where indicador_codigo = 'ips_indice' and territorio_codigo = '2203909'`,
    );
    expect(rows).toEqual([{ valor: "60.75", farol: "neutro" }]);
  }, 60_000);
});
