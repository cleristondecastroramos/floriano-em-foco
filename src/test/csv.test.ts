import { describe, expect, it } from "vitest";

import { cabecalhoCsv, gerarCsv, nomeDoArquivoCsv } from "@/lib/csv";
import type { IndicadorRecente, ValorSerie } from "@/types/banco";

const indicador = {
  indicador_codigo: "taxa_teste",
  indicador_nome: 'Taxa "teste"; com separador',
  territorio_nome: "Floriano",
  unidade: "%",
  casas_decimais: 1,
  fonte_nome: "=Fonte",
  fonte_orgao: "Órgão",
} as IndicadorRecente;

const linha = (
  periodo: string,
  valor: number | null,
  situacao: ValorSerie["situacao"],
  observacao: string | null = null,
): ValorSerie => ({
  periodo,
  valor,
  situacao,
  observacao,
  atualizado_em: "2026-12-17T00:00:00Z",
});

describe("CSV", () => {
  const csv = gerarCsv(indicador, [
    linha("2024-01-01", 12.345, "ok"),
    linha("2025-01-01", null, "suprimido", "sigilo"),
  ]);
  const linhas = csv.slice(1).trimEnd().split("\r\n");

  it("começa com BOM e usa CRLF e ponto e vírgula", () => {
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.endsWith("\r\n")).toBe(true);
    expect(linhas[0]).toBe(cabecalhoCsv.join(";"));
    expect(linhas).toHaveLength(3);
  });

  it("usa vírgula decimal e deixa vazio, nunca zero, o valor suprimido", () => {
    expect(linhas[1]).toContain(";2024-01-01;12,3;%;ok;");
    expect(linhas[2]).toContain(";2025-01-01;;%;suprimido;sigilo;");
  });

  it("escapa aspas e separadores e neutraliza fórmulas", () => {
    expect(linhas[1]).toContain('"Taxa ""teste""; com separador"');
    expect(linhas[1]).toContain(";'=Fonte;");
  });

  it("nomeia o arquivo pelo indicador", () => {
    expect(nomeDoArquivoCsv("mds_cras")).toBe("floriano-mds-cras.csv");
  });
});
