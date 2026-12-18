/** Cores do mapa e da legenda (as mesmas nos dois lugares). */
export const CORES = {
  municipio: "#1f4d3a",
  borda: "#35614f",
  bairro: "#3f8f74",
  urbana: "#c2702b",
  rural: "#7aa95c",
  aglomerado: "#ffffff",
  semDado: "#bdbdbd",
} as const;

/**
 * Escala sequencial (verdes do ColorBrewer, segura para daltonismo), do menor para o maior
 * valor, com 1 a 5 classes.
 */
const VERDES = ["#edf8e9", "#bae4b3", "#74c476", "#31a354", "#006d2c"] as const;
const ESCOLHA: Record<number, number[]> = {
  1: [3],
  2: [1, 3],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 3, 4],
};

export function coresDasClasses(quantidade: number): string[] {
  return (ESCOLHA[quantidade] ?? []).map((i) => VERDES[i]!);
}
