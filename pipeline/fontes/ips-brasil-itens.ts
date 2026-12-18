// Estrutura do IPS Brasil (índice → 3 dimensões → 12 componentes → indicadores) e metadados de
// cada indicador, conferidos no Anexo II ("Limites superiores e inferiores dos indicadores") e
// nas fichas do Anexo I dos relatórios metodológicos de 2024, 2025 e 2026:
//   https://ipsbrasil.org.br/relatorios/download/IpsBrasil2024_RelMetodo_PT.pdf
//   https://ipsbrasil.org.br/relatorios/download/IPS_Brasil2025_RelMETODOLOGICO_PT_WEB_v2.pdf
//   https://ipsbrasil.org.br/relatorios/download/IPSBrasil2026_RMETODOLOGICO_PT_DIGITAL.pdf
// `colunas` traz o nome exato da coluna no CSV de cada edição (o nome muda entre edições).
// `maiorMelhor` segue a coluna "Indicador invertido para cálculo do IPS?" (Sim → menor é melhor).
// `naoConfirmada` lista edições em que a unidade publicada não confere com os valores do CSV;
// nesses casos o valor é gravado como indisponível, com o motivo (não supomos a unidade).

export type Edicao = "2024" | "2025" | "2026";
export const EDICOES: readonly Edicao[] = ["2024", "2025", "2026"];

export type Nivel = "indice" | "dimensao" | "componente" | "indicador";

export type ItemIps = {
  codigo: string;
  nome: string;
  nivel: Nivel;
  pai: string | null;
  unidade: string;
  maiorMelhor: boolean;
  colunas: Partial<Record<Edicao, string>>;
  naoConfirmada?: Partial<Record<Edicao, string>>;
};

const nota = "pontos (0 a 100)";
const todas = (nome: string): Record<Edicao, string> => ({
  "2024": nome,
  "2025": nome,
  "2026": nome,
});

const estrutura: Omit<ItemIps, "maiorMelhor" | "unidade">[] = [
  {
    codigo: "ips_indice",
    nome: "Índice de Progresso Social",
    nivel: "indice",
    pai: null,
    colunas: todas("Índice de Progresso Social"),
  },
  {
    codigo: "ips_dimensao_necessidades_basicas",
    nome: "Necessidades Humanas Básicas",
    nivel: "dimensao",
    pai: "ips_indice",
    colunas: todas("Necessidades Humanas Básicas"),
  },
  {
    codigo: "ips_dimensao_fundamentos",
    nome: "Fundamentos do Bem-estar",
    nivel: "dimensao",
    pai: "ips_indice",
    colunas: todas("Fundamentos do Bem-estar"),
  },
  {
    codigo: "ips_dimensao_oportunidades",
    nome: "Oportunidades",
    nivel: "dimensao",
    pai: "ips_indice",
    colunas: todas("Oportunidades"),
  },
  {
    codigo: "ips_componente_nutricao_cuidados",
    nome: "Nutrição e Cuidados Médicos Básicos",
    nivel: "componente",
    pai: "ips_dimensao_necessidades_basicas",
    colunas: todas("Nutrição e Cuidados Médicos Básicos"),
  },
  {
    codigo: "ips_componente_agua_saneamento",
    nome: "Água e Saneamento",
    nivel: "componente",
    pai: "ips_dimensao_necessidades_basicas",
    colunas: todas("Água e Saneamento"),
  },
  {
    codigo: "ips_componente_moradia",
    nome: "Moradia",
    nivel: "componente",
    pai: "ips_dimensao_necessidades_basicas",
    colunas: todas("Moradia"),
  },
  {
    codigo: "ips_componente_seguranca",
    nome: "Segurança Pessoal",
    nivel: "componente",
    pai: "ips_dimensao_necessidades_basicas",
    colunas: todas("Segurança Pessoal"),
  },
  {
    codigo: "ips_componente_conhecimento_basico",
    nome: "Acesso ao Conhecimento Básico",
    nivel: "componente",
    pai: "ips_dimensao_fundamentos",
    colunas: todas("Acesso ao Conhecimento Básico"),
  },
  {
    codigo: "ips_componente_informacao",
    nome: "Acesso à Informação e Comunicação",
    nivel: "componente",
    pai: "ips_dimensao_fundamentos",
    colunas: todas("Acesso à Informação e Comunicação"),
  },
  {
    codigo: "ips_componente_saude_bem_estar",
    nome: "Saúde e Bem-estar",
    nivel: "componente",
    pai: "ips_dimensao_fundamentos",
    colunas: todas("Saúde e Bem-estar"),
  },
  {
    codigo: "ips_componente_meio_ambiente",
    nome: "Qualidade do Meio Ambiente",
    nivel: "componente",
    pai: "ips_dimensao_fundamentos",
    colunas: todas("Qualidade do Meio Ambiente"),
  },
  {
    codigo: "ips_componente_direitos",
    nome: "Direitos Individuais",
    nivel: "componente",
    pai: "ips_dimensao_oportunidades",
    colunas: todas("Direitos Individuais"),
  },
  {
    codigo: "ips_componente_liberdades",
    nome: "Liberdades Individuais e de Escolha",
    nivel: "componente",
    pai: "ips_dimensao_oportunidades",
    colunas: todas("Liberdades Individuais e de Escolha"),
  },
  {
    codigo: "ips_componente_inclusao",
    nome: "Inclusão Social",
    nivel: "componente",
    pai: "ips_dimensao_oportunidades",
    colunas: todas("Inclusão Social"),
  },
  {
    codigo: "ips_componente_educacao_superior",
    nome: "Acesso à Educação Superior",
    nivel: "componente",
    pai: "ips_dimensao_oportunidades",
    colunas: todas("Acesso à Educação Superior"),
  },
];

type Ind = [
  codigo: string,
  nome: string,
  pai: string,
  unidade: string,
  maiorMelhor: boolean,
  colunas: Partial<Record<Edicao, string>>,
  naoConfirmada?: Partial<Record<Edicao, string>>,
];

const MENOR = false;
const MAIOR = true;
const c = (a: string, b = a, d = b): Record<Edicao, string> => ({
  "2024": a,
  "2025": b,
  "2026": d,
});

const indicadores: Ind[] = [
  // Nutrição e Cuidados Médicos Básicos
  [
    "ips_cobertura_vacinal_polio",
    "Cobertura vacinal (poliomielite)",
    "ips_componente_nutricao_cuidados",
    "% da população-alvo",
    MAIOR,
    c(
      "Cobertura Vacinal (Poliomielite)",
      "Cobertura Vacinal (Poliomielite)",
      "Cobertura Vacinal (poliomielite)",
    ),
  ],
  [
    "ips_hospitalizacoes_atencao_primaria",
    "Hospitalizações por condições sensíveis à atenção primária",
    "ips_componente_nutricao_cuidados",
    "internações por 100 mil habitantes",
    MENOR,
    todas("Hospitalizações por Condições Sensíveis à Atenção Primária"),
  ],
  [
    "ips_mortalidade_atencao_primaria",
    "Mortalidade ajustada por condições sensíveis à atenção primária",
    "ips_componente_nutricao_cuidados",
    "óbitos por 100 mil habitantes",
    MENOR,
    todas("Mortalidade Ajustada por Condições Sensíveis à Atenção Primária"),
  ],
  [
    "ips_mortalidade_ate_5_anos",
    "Mortalidade infantil até 5 anos",
    "ips_componente_nutricao_cuidados",
    "óbitos por mil nascidos vivos",
    MENOR,
    c(
      "Mortalidade Infantil até 5 Anos",
      "Mortalidade Infantil até 5 Anos",
      "Mortalidade Infantil até 5 anos",
    ),
  ],
  [
    "ips_subnutricao",
    "Subnutrição",
    "ips_componente_nutricao_cuidados",
    "% da população pesquisada",
    MENOR,
    todas("Subnutrição"),
  ],
  // Água e Saneamento
  [
    "ips_agua_rede",
    "Abastecimento de água via rede de distribuição",
    "ips_componente_agua_saneamento",
    "% de domicílios",
    MAIOR,
    c(
      "Abastecimento de Água via Rede de Distribuição",
      "Abastecimento de Água via Rede de Distribuição",
      "Abastecimento de Água Via Rede de Distribuição",
    ),
  ],
  [
    "ips_esgotamento_adequado",
    "Esgotamento sanitário adequado",
    "ips_componente_agua_saneamento",
    "% de domicílios",
    MAIOR,
    todas("Esgotamento Sanitário Adequado"),
  ],
  [
    "ips_indice_abastecimento_agua",
    "Índice de abastecimento de água",
    "ips_componente_agua_saneamento",
    "% da população",
    MAIOR,
    todas("Índice de Abastecimento de Água"),
  ],
  [
    "ips_perdas_agua",
    "Índice de perdas de água na distribuição",
    "ips_componente_agua_saneamento",
    "% do volume de água fornecido",
    MENOR,
    todas("Índice de Perdas de Água na Distribuição"),
  ],
  // Moradia
  [
    "ips_coleta_residuos",
    "Domicílios com coleta de resíduos adequada",
    "ips_componente_moradia",
    "% de domicílios",
    MAIOR,
    todas("Domicílios com Coleta de Resíduos Adequada"),
  ],
  [
    "ips_iluminacao_adequada",
    "Domicílios com iluminação elétrica adequada",
    "ips_componente_moradia",
    "% de domicílios",
    MAIOR,
    todas("Domicílios com Iluminação Elétrica Adequada"),
  ],
  [
    "ips_paredes_adequadas",
    "Domicílios com paredes adequadas",
    "ips_componente_moradia",
    "% de domicílios",
    MAIOR,
    todas("Domicílios com Paredes Adequadas"),
  ],
  [
    "ips_pisos_adequados",
    "Domicílios com pisos adequados",
    "ips_componente_moradia",
    "% de domicílios",
    MAIOR,
    c(
      "Domicílios com Piso Adequado",
      "Domicílios com Piso Adequado",
      "Domicílios com Pisos Adequados",
    ),
  ],
  // Segurança Pessoal
  [
    "ips_assassinatos_jovens",
    "Assassinatos de jovens",
    "ips_componente_seguranca",
    "óbitos por 100 mil jovens de 15 a 29 anos",
    MENOR,
    todas("Assassinatos de Jovens"),
  ],
  [
    "ips_assassinatos_mulheres",
    "Assassinatos de mulheres",
    "ips_componente_seguranca",
    "óbitos por 100 mil mulheres",
    MENOR,
    todas("Assassinatos de Mulheres"),
  ],
  [
    "ips_homicidios",
    "Homicídios",
    "ips_componente_seguranca",
    "óbitos por 100 mil habitantes",
    MENOR,
    todas("Homicídios"),
  ],
  [
    "ips_mortes_transito",
    "Mortes por acidentes de transporte",
    "ips_componente_seguranca",
    "óbitos por 100 mil habitantes",
    MENOR,
    c(
      "Mortes por Acidente de Transporte",
      "Mortes por Acidente de Transporte",
      "Mortes por Acidentes de Transporte",
    ),
  ],
  // Acesso ao Conhecimento Básico
  [
    "ips_abandono_fundamental",
    "Abandono no ensino fundamental",
    "ips_componente_conhecimento_basico",
    "% de alunos",
    MENOR,
    todas("Abandono no Ensino Fundamental"),
  ],
  [
    "ips_abandono_medio",
    "Abandono no ensino médio",
    "ips_componente_conhecimento_basico",
    "% de alunos",
    MENOR,
    todas("Abandono no Ensino Médio"),
  ],
  [
    "ips_distorcao_medio",
    "Distorção idade-série no ensino médio",
    "ips_componente_conhecimento_basico",
    "% de alunos",
    MENOR,
    todas("Distorção Idade-Série no Ensino Médio"),
  ],
  [
    "ips_evasao_medio",
    "Evasão no ensino médio",
    "ips_componente_conhecimento_basico",
    "% de alunos",
    MENOR,
    todas("Evasão no Ensino Médio"),
  ],
  [
    "ips_ideb_fundamental",
    "Ideb do ensino fundamental",
    "ips_componente_conhecimento_basico",
    "pontos (0 a 10)",
    MAIOR,
    todas("Ideb Ensino Fundamental"),
  ],
  [
    "ips_reprovacao_medio",
    "Reprovação escolar no ensino médio",
    "ips_componente_conhecimento_basico",
    "% de alunos",
    MENOR,
    todas("Reprovação Escolar no Ensino Médio"),
  ],
  // Acesso à Informação e Comunicação
  [
    "ips_cobertura_4g_5g",
    "Cobertura de internet móvel (4G/5G)",
    "ips_componente_informacao",
    "% de moradores cobertos",
    MAIOR,
    todas("Cobertura de Internet Móvel (4G/5G)"),
  ],
  [
    "ips_banda_larga_fixa",
    "Densidade de internet banda larga fixa",
    "ips_componente_informacao",
    "acessos por 100 domicílios",
    MAIOR,
    todas("Densidade de Internet Banda Larga Fixa"),
  ],
  [
    "ips_telefonia_movel",
    "Densidade de telefonia móvel",
    "ips_componente_informacao",
    "acessos por 100 habitantes",
    MAIOR,
    c("Densidade de Telefonia Móvel", "Densidade de Telefonia Móvel", "Densidade Telefonia Móvel"),
  ],
  [
    "ips_qualidade_internet_movel",
    "Qualidade de internet móvel",
    "ips_componente_informacao",
    "% de conexões sem quedas ou congestionamentos",
    MAIOR,
    todas("Qualidade de Internet Móvel"),
    {
      "2024":
        'o relatório de 2024 dá a unidade como "porcentagem de quedas ou congestionamentos", o contrário do sentido do indicador e dos valores publicados',
    },
  ],
  // Saúde e Bem-estar
  [
    "ips_ultraprocessados",
    "Consumo de alimentos ultraprocessados",
    "ips_componente_saude_bem_estar",
    "% da população adolescente e adulta pesquisada",
    MENOR,
    { "2025": "Consumo de Alimentos Ultraprocessados", "2026": "Consumo de ultraprocessados" },
  ],
  [
    "ips_expectativa_vida",
    "Expectativa de vida",
    "ips_componente_saude_bem_estar",
    "anos",
    MAIOR,
    todas("Expectativa de Vida"),
  ],
  [
    "ips_mortalidade_15_50",
    "Mortalidade entre 15 e 50 anos",
    "ips_componente_saude_bem_estar",
    "óbitos por 100 mil habitantes de 15 a 50 anos",
    MENOR,
    todas("Mortalidade entre 15 e 50 anos"),
    {
      "2024":
        "os valores publicados (de 0,2 a 8,3) não estão na escala de óbitos por 100 mil habitantes indicada no relatório",
      "2025":
        "os valores publicados (de 0,5 a 6,9) não estão na escala de óbitos por 100 mil habitantes indicada no relatório",
    },
  ],
  [
    "ips_mortalidade_cronicas",
    "Mortalidade por doenças crônicas não transmissíveis",
    "ips_componente_saude_bem_estar",
    "óbitos por 100 mil habitantes, ajustados por idade",
    MENOR,
    c(
      "Mortalidade por Doenças Crônicas Não Transmissíveis",
      "Mortalidade por Doenças Crônicas Não Transmissíveis",
      "Mortalidades por Doenças Crônicas Não Transmissíveis",
    ),
  ],
  [
    "ips_obesidade",
    "Obesidade",
    "ips_componente_saude_bem_estar",
    "% da população",
    MENOR,
    todas("Obesidade"),
  ],
  [
    "ips_suicidios",
    "Suicídios",
    "ips_componente_saude_bem_estar",
    "óbitos por 100 mil habitantes",
    MENOR,
    todas("Suicídios"),
  ],
  // Qualidade do Meio Ambiente
  [
    "ips_areas_verdes",
    "Áreas verdes urbanas",
    "ips_componente_meio_ambiente",
    "% da mancha urbana com vegetação",
    MAIOR,
    todas("Áreas Verdes Urbanas"),
  ],
  [
    "ips_emissoes_co2e",
    "Emissões de CO₂e por habitante",
    "ips_componente_meio_ambiente",
    "t CO₂e por habitante",
    MENOR,
    todas("Emissões de CO₂e por Habitante"),
  ],
  [
    "ips_focos_calor",
    "Focos de calor",
    "ips_componente_meio_ambiente",
    "focos por 10 mil habitantes",
    MENOR,
    todas("Focos de Calor"),
  ],
  [
    "ips_vulnerabilidade_climatica",
    "Índice de Vulnerabilidade Climática dos Municípios (IVCM)",
    "ips_componente_meio_ambiente",
    "pontos (0 a 100)",
    MENOR,
    c(
      "Índice de Vulnerabilidade Climática dos Municípios",
      "Índice de Vulnerabilidade Climática dos Municípios",
      "Índice de Vulnerabilidade Climática dos Municípios (IVCM)",
    ),
  ],
  [
    "ips_supressao_vegetacao",
    "Supressão da vegetação primária e secundária",
    "ips_componente_meio_ambiente",
    "% da área suprimida",
    MENOR,
    todas("Supressão da Vegetação Primária e Secundária"),
  ],
  // Direitos Individuais
  [
    "ips_programas_direitos_humanos",
    "Acesso a programas de direitos humanos",
    "ips_componente_direitos",
    "programas (escala de 0 a 15)",
    MAIOR,
    todas("Acesso a Programas de Direitos Humanos"),
  ],
  [
    "ips_acoes_minorias",
    "Existência de ações para direitos de minorias",
    "ips_componente_direitos",
    "ações (escala de 0 a 11)",
    MAIOR,
    todas("Existência de Ações para Direitos de Minorias"),
  ],
  [
    "ips_atendimento_justica",
    "Índice de atendimento à demanda de justiça",
    "ips_componente_direitos",
    "% de processos baixados em relação aos casos novos",
    MAIOR,
    todas("Índice de Atendimento à Demanda de Justiça"),
  ],
  [
    "ips_resposta_processos_familiares",
    "Resposta a processos familiares",
    "ips_componente_direitos",
    "dias até o primeiro julgamento",
    MENOR,
    { "2025": "Resposta a Processos Familiares", "2026": "Resposta a Processos Familiares" },
    {
      "2026":
        "os valores publicados (de 3,7 a 92,9) não estão na escala de dias indicada no relatório (limite de 2.368 dias)",
    },
  ],
  [
    "ips_resposta_processos_previdenciarios",
    "Resposta a processos previdenciários",
    "ips_componente_direitos",
    "dias até o primeiro julgamento",
    MENOR,
    {
      "2025": "Resposta a Processos Previdenciários",
      "2026": "Resposta a Processos Previdenciários",
    },
  ],
  [
    "ips_congestionamento_processos",
    "Taxa de congestionamento líquida de processos",
    "ips_componente_direitos",
    "% de processos",
    MENOR,
    c(
      "Taxa de Congestionamento Líquido de Processos",
      "Taxa de Congestionamento Líquido de Processos",
      "Taxa de Congestionamento Líquida de Processos",
    ),
    {
      "2026":
        "os valores publicados (até 381,6) não cabem na escala de 0 a 100% indicada no relatório",
    },
  ],
  // Liberdades Individuais e de Escolha
  [
    "ips_cultura_lazer_esporte",
    "Acesso à cultura, lazer e esporte",
    "ips_componente_liberdades",
    "estruturas (escala de 0 a 10)",
    MAIOR,
    todas("Acesso à Cultura, Lazer e Esporte"),
  ],
  [
    "ips_gravidez_adolescencia",
    "Gravidez na adolescência (até 19 anos)",
    "ips_componente_liberdades",
    "% dos nascidos vivos",
    MENOR,
    c(
      "Gravidez na Adolescência (<19 anos)",
      "Gravidez na Adolescência (<19 anos)",
      "Gravidez na Adolescência (<19)",
    ),
  ],
  [
    "ips_vulnerabilidade_cadunico",
    "Índice de Vulnerabilidade das Famílias do CadÚnico (IVCAD)",
    "ips_componente_liberdades",
    "índice (0 a 1)",
    MENOR,
    {
      "2025": "Índice de Vulnerabilidade das Famílias do CadÚnico (IVCAD)",
      "2026": "Índice de Vulnerabilidade das Famílias do CadÚnico (IVCAD)",
    },
  ],
  [
    "ips_pracas_parques",
    "Praças e parques em áreas urbanas",
    "ips_componente_liberdades",
    "hectares por 10 mil habitantes",
    MAIOR,
    todas("Praças e Parques em Áreas Urbanas"),
  ],
  [
    "ips_trabalho_infantil",
    "Trabalho infantil",
    "ips_componente_liberdades",
    "casos por 10 mil famílias",
    MENOR,
    { "2024": "Trabalho Infantil" },
  ],
  // Inclusão Social
  [
    "ips_familias_situacao_rua",
    "Famílias em situação de rua",
    "ips_componente_inclusao",
    "casos por 10 mil famílias",
    MENOR,
    { "2025": "Famílias em Situação de Rua", "2026": "Famílias em Situação de Rua" },
  ],
  [
    "ips_paridade_genero_camara",
    "Paridade de gênero na Câmara Municipal",
    "ips_componente_inclusao",
    "índice (0 a 1)",
    MAIOR,
    todas("Paridade de Gênero na Câmara Municipal"),
  ],
  [
    "ips_paridade_negros_camara",
    "Paridade de negros na Câmara Municipal",
    "ips_componente_inclusao",
    "índice (0 a 1)",
    MAIOR,
    todas("Paridade de Negros na Câmara Municipal"),
  ],
  [
    "ips_violencia_indigenas",
    "Violência contra indígenas",
    "ips_componente_inclusao",
    "casos por 10 mil indígenas",
    MENOR,
    c("Violência contra Indígenas", "Violência contra Indígenas", "Violência Contra Indígenas"),
  ],
  [
    "ips_violencia_mulheres",
    "Violência contra mulheres",
    "ips_componente_inclusao",
    "casos por 100 mil mulheres",
    MENOR,
    c("Violência contra Mulheres", "Violência contra Mulheres", "Violência Contra Mulheres"),
  ],
  [
    "ips_violencia_negros",
    "Violência contra negros",
    "ips_componente_inclusao",
    "casos por 100 mil pessoas negras",
    MENOR,
    c("Violência contra Negros", "Violência contra Negros", "Violência Contra Negros"),
  ],
  // Acesso à Educação Superior
  [
    "ips_empregados_ensino_superior",
    "Empregados com ensino superior",
    "ips_componente_educacao_superior",
    "empregados com nível superior por mil habitantes",
    MAIOR,
    todas("Empregados com Ensino Superior"),
  ],
  [
    "ips_mulheres_ensino_superior",
    "Mulheres empregadas com ensino superior",
    "ips_componente_educacao_superior",
    "empregadas com nível superior por mil mulheres",
    MAIOR,
    todas("Mulheres Empregadas com Ensino Superior"),
  ],
  [
    "ips_enem_media",
    "Nota média no Enem",
    "ips_componente_educacao_superior",
    "pontos (200 a 1.000)",
    MAIOR,
    { "2024": "Nota Média no Enem" },
  ],
  [
    "ips_enem_mediana",
    "Nota mediana no Enem",
    "ips_componente_educacao_superior",
    "pontos (200 a 1.000)",
    MAIOR,
    { "2025": "Nota Mediana do Enem", "2026": "Nota Mediana no Enem" },
  ],
];

export const ITENS: readonly ItemIps[] = [
  ...estrutura.map((e) => ({ ...e, unidade: nota, maiorMelhor: true })),
  ...indicadores.map(([codigo, nome, pai, unidade, maiorMelhor, colunas, naoConfirmada]) => ({
    codigo,
    nome,
    nivel: "indicador" as const,
    pai,
    unidade,
    maiorMelhor,
    colunas,
    ...(naoConfirmada ? { naoConfirmada } : {}),
  })),
];

/** Colunas do CSV que não são notas nem indicadores do IPS (descrição do município). */
export const COLUNAS_DESCRITIVAS = [
  /^Município$/,
  /^UF$/,
  /^ÁREA km²$/,
  /^POPULAÇÃO \d{4}$/,
  /^PIB PER CAPITA$/,
];
