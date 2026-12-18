/**
 * IPS Brasil (Índice de Progresso Social): chave de publicação e textos obrigatórios.
 *
 * A licença dos DADOS do IPS Brasil ainda não foi confirmada por escrito (os relatórios
 * metodológicos são CC BY 4.0, mas o portal de dados não indica licença). Enquanto
 * IPS_PUBLICADO for false:
 *   - a ingestão recusa gravar a fonte ips_brasil no banco (o modo seco continua funcionando);
 *   - o site não mostra a página /ips, a seção do IPS nem o link no sitemap.
 * Para publicar: confirmar a licença, trocar para true, aplicar a migração do farol
 * (20261220120000_farol_de_desempenho) e rodar `npm run ingestao:ips`. Ver docs/ingestao.md.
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
