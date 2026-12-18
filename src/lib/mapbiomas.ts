// MapBiomas: textos compartilhados pela carga (pipeline/fontes/mapbiomas.ts) e pelas páginas.
// Sem zod: este arquivo vai para o navegador.

export const CODIGO_FONTE_MAPBIOMAS = "mapbiomas";

/** Página oficial das estatísticas, o [LINK] da citação exigida pelo MapBiomas. */
export const URL_ESTATISTICAS_MAPBIOMAS = "https://brasil.mapbiomas.org/downloads/estatisticas/";

/**
 * Observação gravada em cada valor: registra a coleção e a data de acesso, de onde a página e o
 * CSV montam a citação. `dataDeAcesso` no formato AAAA-MM-DD.
 */
export function observacaoMapbiomas(colecao: string, dataDeAcesso: string, extra?: string): string {
  const [ano, mes, dia] = dataDeAcesso.split("-");
  const base = `Coleção ${colecao} do MapBiomas, acesso em ${dia}/${mes}/${ano}.`;
  return extra ? `${base} ${extra}` : base;
}

const PADRAO_OBSERVACAO = /^Coleção (\S+) do MapBiomas, acesso em (\d{2}\/\d{2}\/\d{4})\./;

/**
 * Citação exigida pelo MapBiomas (aba READ_ME das planilhas de estatísticas), com a coleção e a
 * data de acesso lidas da observação do valor. Devolve null se a observação não tem esse formato.
 */
export function citacaoMapbiomas(observacao: string | null | undefined): string | null {
  const m = observacao ? PADRAO_OBSERVACAO.exec(observacao) : null;
  if (!m) return null;
  return (
    `Projeto MapBiomas – Coleção ${m[1]} da Série Anual de Mapas de Cobertura e Uso da Terra ` +
    `do Brasil, acessado em ${m[2]} através do link: ${URL_ESTATISTICAS_MAPBIOMAS}`
  );
}

/** Citação a acompanhar um valor no download, conforme a fonte; null se a fonte não exige. */
export function citacaoDoValor(
  fonteCodigo: string,
  observacao: string | null | undefined,
): string | null {
  return fonteCodigo === CODIGO_FONTE_MAPBIOMAS ? citacaoMapbiomas(observacao) : null;
}

/** Aviso do último ano para a cobertura: a nota metodológica não traz explicação própria. */
export const AVISO_ULTIMO_ANO_COBERTURA =
  "O último ano da série pode ser revisto em coleções futuras.";

/**
 * Aviso do último ano para a perda de vegetação nativa, só com o que afirma o apêndice oficial
 * "Native Vegetation Loss and Secondary Vegetation – Appendix", Coleção 11, versão 1 (outubro de
 * 2026), seção 2.2.6.
 */
export const AVISO_ULTIMO_ANO_PERDA =
  "No último ano da série, a perda é identificada com três anos anteriores de vegetação, mas sem o ano seguinte para confirmar que o uso antrópico continuou. Segundo o MapBiomas, eventos perto do último ano têm menos evidência e podem ser revistos quando houver novas observações anuais (apêndice metodológico de perda de vegetação nativa e vegetação secundária, Coleção 11, outubro de 2026).";

/**
 * Descrições oficiais do Mosaico de usos na legenda da Coleção 11 ("Descrição da legenda",
 * MapBiomas, agosto de 2026), nos dois biomas de Floriano.
 */
export const DESCRICAO_MOSAICO_DE_USOS =
  "na legenda oficial do MapBiomas, Mosaico de usos são, na Caatinga, “áreas de uso agropecuário onde não foi possível distinguir entre pastagem e agricultura. Pode incluir áreas de ocupação periurbana, como chácaras, sítios e condomínios”; no Cerrado, “paisagens agropecuárias em que não é possível distinguir claramente entre pastagem e agricultura. Essa classe pode incluir áreas em estágios iniciais de regeneração natural, zonas antropizadas dentro de áreas protegidas (excluindo APAs e Terras Indígenas) e áreas periurbanas, como pequenas fazendas, propriedades rurais e conjuntos habitacionais”.";

/** Limitações mostradas em destaque (selo) na página do indicador. */
export const SELOS_DE_LIMITACAO: Readonly<Record<string, string>> = {
  mapbiomas_mosaico_de_usos: DESCRICAO_MOSAICO_DE_USOS,
  mapbiomas_perda_vegetacao_nativa: AVISO_ULTIMO_ANO_PERDA,
};
