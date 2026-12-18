/**
 * Indicadores que saíram do site e têm um equivalente: o endereço antigo redireciona (301) para o
 * novo, para não quebrar links já divulgados. Só entra aqui o que mede a mesma coisa.
 *
 * - tesouro_minimo_educacao e tesouro_fundeb_remuneracao (Siconfi) foram substituídos pelos
 *   mínimos do SIOPE (migração 20261226120000_remove_minimos_educacao_siconfi, PR #21).
 */
export const INDICADORES_SUBSTITUIDOS: Readonly<Record<string, string>> = {
  tesouro_minimo_educacao: "siope_mde",
  tesouro_fundeb_remuneracao: "siope_fundeb_remuneracao",
};

/** Código do indicador que substitui `codigo`, ou undefined se ele não foi substituído. */
export function substitutoDe(codigo: string): string | undefined {
  return Object.hasOwn(INDICADORES_SUBSTITUIDOS, codigo)
    ? INDICADORES_SUBSTITUIDOS[codigo]
    : undefined;
}
