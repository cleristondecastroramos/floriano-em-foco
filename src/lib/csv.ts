import { citacaoDoValor } from "@/lib/mapbiomas";
import type { IndicadorRecente, ValorSerie } from "@/types/banco";

/**
 * CSV da série de um indicador, no formato que o Excel e o LibreOffice em português abrem
 * direto: separador ";", vírgula decimal, UTF-8 com BOM e linhas terminadas em CRLF.
 * Valores suprimidos ou indisponíveis ficam com a coluna "valor" vazia, nunca zero.
 * A coluna "citacao" traz a citação exigida pela fonte, quando ela exige (ex.: MapBiomas).
 */
export const cabecalhoCsv = [
  "indicador",
  "nome",
  "territorio",
  "periodo",
  "valor",
  "unidade",
  "situacao",
  "observacao",
  "fonte",
  "orgao",
  "atualizado_em",
  "citacao",
] as const;

function campo(texto: string): string {
  // Evita que planilhas interpretem o texto como fórmula.
  const seguro = /^[=+\-@\t\r]/.test(texto) ? `'${texto}` : texto;
  return /[;"\r\n]/.test(seguro) ? `"${seguro.replaceAll('"', '""')}"` : seguro;
}

function numero(valor: number | null, casas: number): string {
  if (valor === null) return "";
  return valor.toFixed(casas).replace(".", ",");
}

export function gerarCsv(indicador: IndicadorRecente, serie: ValorSerie[]): string {
  const linhas = serie.map((v) =>
    [
      campo(indicador.indicador_codigo),
      campo(indicador.indicador_nome),
      campo(indicador.territorio_nome),
      v.periodo,
      v.situacao === "ok" ? numero(v.valor, indicador.casas_decimais) : "",
      campo(indicador.unidade),
      v.situacao,
      campo(v.observacao ?? ""),
      campo(indicador.fonte_nome),
      campo(indicador.fonte_orgao),
      v.atualizado_em,
      campo(citacaoDoValor(indicador.fonte_codigo, v.observacao) ?? ""),
    ].join(";"),
  );
  return `\uFEFF${[cabecalhoCsv.join(";"), ...linhas].join("\r\n")}\r\n`;
}

export function nomeDoArquivoCsv(codigo: string): string {
  return `floriano-${codigo.replaceAll("_", "-")}.csv`;
}
