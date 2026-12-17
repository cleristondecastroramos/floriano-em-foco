/**
 * Anos do INEP a baixar nesta execução, escolhidos pela variável INEP_ANOS (ex.: `2026` ou
 * `2024,2025`). Vale para todas as fontes do INEP que têm um arquivo por ano (Sinopse e taxas
 * de rendimento). Sem a variável, baixa todos os anos conferidos.
 */
export function anosDoInep(
  conferidos: readonly number[],
  texto: string | undefined = process.env["INEP_ANOS"],
): number[] {
  if (!texto?.trim()) return [...conferidos];
  const anos = texto.split(",").map((t) => Number(t.trim()));
  const invalidos = anos.filter((a) => !conferidos.includes(a));
  if (invalidos.length > 0 || anos.length === 0) {
    throw new Error(`INEP_ANOS inválido: "${texto}" (anos conferidos: ${conferidos.join(", ")})`);
  }
  return [...new Set(anos)].sort((a, b) => a - b);
}
