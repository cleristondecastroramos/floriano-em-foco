// Página inicial: destaques, perguntas e busca de indicadores. Sem zod (vai para o navegador).
import { eixos, nomeDoEixo, type Eixo, type IndicadorRecente } from "@/lib/indicadores";

/**
 * Números de destaque, no máximo um por tema. A escolha é editorial (revisada pelo mantenedor);
 * o texto de variação de cada um vem de regraVariacao (src/lib/titulos.ts), calculado da série.
 * Só aparecem os que existem no banco com valor publicado.
 */
export const DESTAQUES: readonly { eixo: Eixo; codigo: string }[] = [
  { eixo: "contexto", codigo: "populacao_estimada" },
  { eixo: "educacao", codigo: "inep_matriculas_educacao_basica" },
  { eixo: "saude", codigo: "cnes_unidades_basicas" },
  { eixo: "assistencia_social", codigo: "mds_bolsa_familia_familias" },
  { eixo: "economia", codigo: "ibge_cempre_pessoal_ocupado" },
  { eixo: "conectividade", codigo: "anatel_banda_larga_acessos" },
];

/** Perguntas que o painel responde, cada uma levando aos indicadores que a respondem. */
export const PERGUNTAS: readonly { pergunta: string; codigos: readonly string[] }[] = [
  {
    pergunta: "Quantas escolas e matrículas tem Floriano?",
    codigos: ["inep_escolas_educacao_basica", "inep_matriculas_educacao_basica"],
  },
  {
    pergunta: "Qual é a nota do Ideb nos anos iniciais do ensino fundamental?",
    codigos: ["inep_ideb_anos_iniciais"],
  },
  {
    pergunta: "A prefeitura aplica o mínimo exigido em educação?",
    codigos: ["siope_mde"],
  },
  {
    pergunta: "Quantas unidades básicas de saúde existem no município?",
    codigos: ["cnes_unidades_basicas"],
  },
  {
    pergunta: "Quantas famílias recebem o Bolsa Família?",
    codigos: ["mds_bolsa_familia_familias"],
  },
  {
    pergunta: "Que parte da população recebe água da rede?",
    codigos: ["sinisa_agua_populacao_atendida"],
  },
  {
    pergunta: "Quantas pessoas trabalham em empresas e organizações de Floriano?",
    codigos: ["ibge_cempre_pessoal_ocupado"],
  },
  {
    pergunta: "Quantos focos de queimada houve no ano?",
    codigos: ["inpe_focos_queimada"],
  },
];

/** Destaques que existem e têm valor publicado, na ordem de DESTAQUES. */
export function destaquesDisponiveis(indicadores: IndicadorRecente[]): IndicadorRecente[] {
  return DESTAQUES.flatMap(({ eixo, codigo }) => {
    const i = indicadores.find((x) => x.indicador_codigo === codigo && x.eixo === eixo);
    return i && i.situacao === "ok" && !i.exemplo ? [i] : [];
  });
}

/** Perguntas cujos indicadores todos existem, com os nomes para o link. */
export function perguntasDisponiveis(indicadores: IndicadorRecente[]) {
  return PERGUNTAS.flatMap(({ pergunta, codigos }) => {
    const achados = codigos.map((c) => indicadores.find((i) => i.indicador_codigo === c));
    if (achados.some((i) => i === undefined)) return [];
    return [{ pergunta, indicadores: achados as IndicadorRecente[] }];
  });
}

/** Quantos indicadores cada tema tem. */
export function contarPorEixo(indicadores: IndicadorRecente[]): Record<Eixo, number> {
  const contagem = Object.fromEntries(eixos.map((e) => [e.id, 0])) as Record<Eixo, number>;
  for (const i of indicadores) if (i.eixo in contagem) contagem[i.eixo as Eixo]++;
  return contagem;
}

const normalizar = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/**
 * Busca de indicadores sem diferença de acentos ou maiúsculas. Cada palavra do termo precisa
 * aparecer no nome, na descrição, na unidade ou no nome do tema. Resultados com todas as palavras
 * no nome vêm primeiro. Termos com menos de 2 letras não buscam.
 */
export function buscarIndicadores(
  indicadores: IndicadorRecente[],
  termo: string,
): IndicadorRecente[] {
  const palavras = normalizar(termo).split(/\s+/).filter(Boolean);
  if (palavras.join("").length < 2) return [];
  const pontuados = indicadores.flatMap((i) => {
    const nome = normalizar(i.indicador_nome);
    const resto = normalizar(`${i.descricao} ${i.unidade} ${nomeDoEixo(i.eixo)}`);
    if (!palavras.every((p) => nome.includes(p) || resto.includes(p))) return [];
    return [{ i, noNome: palavras.every((p) => nome.includes(p)) ? 0 : 1 }];
  });
  return pontuados
    .sort(
      (a, b) =>
        a.noNome - b.noNome || a.i.indicador_nome.localeCompare(b.i.indicador_nome, "pt-BR"),
    )
    .map((p) => p.i);
}
