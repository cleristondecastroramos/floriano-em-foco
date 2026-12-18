/**
 * IPS Brasil (Índice de Progresso Social): chave de publicação e textos obrigatórios.
 *
 * A licença dos DADOS do IPS Brasil ainda não foi confirmada por escrito (os relatórios
 * metodológicos são CC BY 4.0, mas o portal de dados não indica licença). Enquanto
 * IPS_PUBLICADO for false:
 *   - a ingestão recusa gravar a fonte ips_brasil no banco (o modo seco continua funcionando);
 *   - o site não mostra a página /ips, a seção do IPS nem o link no sitemap.
 * Para publicar: confirmar a licença, trocar para true, aplicar a migração do farol
 * (20261227120000_farol_de_desempenho) e rodar `npm run ingestao:ips`. Ver docs/ingestao.md.
 *
 * Este arquivo é lido pelo site e pelo pipeline: não importe nada com alias "@/" aqui.
 */
export const IPS_PUBLICADO = false;

export const CODIGO_FONTE_IPS = "ips_brasil";

/** Aviso do próprio IPS Brasil, exibido sempre que houver mais de uma edição na tela. */
export const AVISO_COMPARABILIDADE =
  "Devido a mudanças nos indicadores e tratamentos estatísticos, os dados do IPS Brasil 2024, 2025 e 2026 não são estritamente comparáveis. Compare as edições com cuidado.";

/** Explicação do farol, exibida sempre junto das cores. */
export const EXPLICACAO_FAROL =
  "O farol compara Floriano com um grupo de 50 municípios de todo o país que estão na mesma faixa de PIB per capita. Verde (relativamente forte): resultado acima da média do grupo por mais de um desvio padrão. Amarelo (relativamente neutro): dentro de um desvio padrão da média. Vermelho (relativamente fraco): abaixo da média por mais de um desvio padrão. Cinza: sem informação para comparar. O farol não diz se o resultado é bom ou ruim em termos absolutos, só em relação a municípios com recursos econômicos parecidos.";

export const textoDoFarol = {
  forte: "Relativamente forte",
  neutro: "Relativamente neutro",
  fraco: "Relativamente fraco",
  sem_informacao: "Sem informação para comparar",
} as const;

export type Farol = keyof typeof textoDoFarol;

/** Edições publicadas, da mais recente para a mais antiga, com o relatório metodológico. */
export const EDICOES_IPS = [
  {
    ano: "2026",
    relatorio:
      "https://ipsbrasil.org.br/relatorios/download/IPSBrasil2026_RMETODOLOGICO_PT_DIGITAL.pdf",
  },
  {
    ano: "2025",
    relatorio:
      "https://ipsbrasil.org.br/relatorios/download/IPS_Brasil2025_RelMETODOLOGICO_PT_WEB_v2.pdf",
  },
  {
    ano: "2024",
    relatorio: "https://ipsbrasil.org.br/relatorios/download/IpsBrasil2024_RelMetodo_PT.pdf",
  },
] as const;

export type AnoIps = (typeof EDICOES_IPS)[number]["ano"];

export function normalizarEdicao(ano?: string): AnoIps {
  return EDICOES_IPS.find((e) => e.ano === ano)?.ano ?? EDICOES_IPS[0].ano;
}

/** Página do município no portal do IPS Brasil (onde o farol foi lido). */
export const urlDoScorecard = (ano: string) =>
  `https://ipsbrasil.org.br/explore/scorecard/2203909?year=${ano}`;

/** Página inicial do IPS Brasil: o link é exigido pela licença dos dados. */
export const URL_IPS_BRASIL = "https://ipsbrasil.org.br/";

/** Citação exigida em toda tela com dados do IPS (com o link, ver features/ips/citacao.tsx). */
export const citacaoIps = (ano: string) =>
  `Fonte: IPS Brasil ${ano} (Índice de Progresso Social), Imazon e parceiros. Dados de Floriano (PI).`;

type ItemDoBanco = {
  codigo: string;
  nome: string;
  pai_codigo: string | null;
  unidade: string;
  casas_decimais: number;
  ordem: number;
};

type ValorDoBanco = {
  indicador_codigo: string;
  periodo: string;
  valor: number | null;
  situacao: "ok" | "suprimido" | "indisponivel";
  observacao: string | null;
  atualizado_em: string;
  farol: Farol | null;
};

export type NoIps = ItemDoBanco & {
  /** Valor da edição escolhida; undefined quando o item não existe nessa edição. */
  valor: ValorDoBanco | undefined;
  filhos: NoIps[];
};

/**
 * Árvore índice → dimensões → componentes → indicadores para uma edição. Itens sem valor na
 * edição (ex.: Trabalho Infantil, só em 2024) ficam de fora dela.
 */
export function montarArvoreIps(
  itens: readonly ItemDoBanco[],
  valores: readonly ValorDoBanco[],
  ano: string,
): NoIps | null {
  const daEdicao = new Map(
    valores.filter((v) => v.periodo.startsWith(`${ano}-`)).map((v) => [v.indicador_codigo, v]),
  );
  const ordenados = [...itens].sort((a, b) => a.ordem - b.ordem);
  const montar = (item: ItemDoBanco): NoIps => ({
    ...item,
    valor: daEdicao.get(item.codigo),
    filhos: ordenados
      .filter((i) => i.pai_codigo === item.codigo && daEdicao.has(i.codigo))
      .map(montar),
  });
  const raiz = ordenados.find((i) => i.pai_codigo === null && daEdicao.has(i.codigo));
  return raiz ? montar(raiz) : null;
}

/** Valores de um item em todas as edições, da mais recente para a mais antiga. */
export function valoresPorEdicao(valores: readonly ValorDoBanco[], codigo: string) {
  return valores
    .filter((v) => v.indicador_codigo === codigo)
    .sort((a, b) => b.periodo.localeCompare(a.periodo));
}

/** Lista do grupo de comparação gravada na observação do índice pela ingestão. */
export function grupoDeComparacao(observacao: string | null | undefined): string[] {
  const lista = observacao?.split("PIB per capita): ")[1];
  if (!lista) return [];
  return lista
    .replace(/\.$/, "")
    .split(", ")
    .filter((m) => m.length > 0);
}
