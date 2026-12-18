/** Termos do glossário, em linguagem simples. Mantenha em ordem alfabética. */
import { IPS_PUBLICADO } from "./ips";

export type Termo = { id: string; termo: string; definicao: string };

/** Termos do IPS Brasil: só aparecem quando o IPS for publicado (ver src/lib/ips.ts). */
export const termosIps: Termo[] = [
  {
    id: "farol",
    termo: "Farol de desempenho (IPS)",
    definicao:
      "Cores que o IPS Brasil usa para comparar Floriano com 50 municípios da mesma faixa de PIB per capita: verde quando o resultado está bem acima da média do grupo, amarelo quando está perto da média, vermelho quando está bem abaixo e cinza quando não há como comparar. Não diz se o resultado é bom ou ruim em termos absolutos.",
  },
  {
    id: "ips",
    termo: "IPS (Índice de Progresso Social)",
    definicao:
      "Nota de 0 a 100 que resume a qualidade de vida no município só com resultados sociais e ambientais, sem usar a renda. É calculado pelo IPS Brasil a cada ano, em três dimensões e doze componentes. As edições 2024, 2025 e 2026 não são estritamente comparáveis.",
  },
];

const termosGerais: Termo[] = [
  {
    id: "atendimento-ambulatorial-sus",
    termo: "Atendimento ambulatorial pelo SUS",
    definicao:
      "Consultas, exames e procedimentos feitos sem internação e pagos pelo Sistema Único de Saúde (SUS).",
  },
  {
    id: "bolsa-familia",
    termo: "Bolsa Família",
    definicao:
      "Programa do governo federal que transfere renda todo mês para famílias em situação de pobreza. Para receber, a família precisa estar no Cadastro Único.",
  },
  {
    id: "cadastro-unico",
    termo: "Cadastro Único (CadÚnico)",
    definicao:
      "Registro do governo federal com as famílias de baixa renda do país. É usado para decidir quem pode participar de programas sociais, como o Bolsa Família. Estar cadastrado não significa receber benefício.",
  },
  {
    id: "caps",
    termo: "CAPS (Centro de Atenção Psicossocial)",
    definicao:
      "Serviço público de saúde mental que atende pessoas com sofrimento psíquico grave ou com problemas ligados ao uso de álcool e outras drogas.",
  },
  {
    id: "censo-escolar",
    termo: "Censo Escolar",
    definicao:
      "Levantamento anual do INEP com todas as escolas de educação básica do país, públicas e privadas. Os números contam a situação na data de referência, a última quarta-feira de maio.",
  },
  {
    id: "cnes",
    termo: "CNES (Cadastro Nacional de Estabelecimentos de Saúde)",
    definicao:
      "Cadastro oficial do Ministério da Saúde com todos os estabelecimentos de saúde do país, públicos e privados: hospitais, postos, clínicas, consultórios e outros.",
  },
  {
    id: "cras",
    termo: "CRAS (Centro de Referência de Assistência Social)",
    definicao:
      "Unidade pública da assistência social que atende famílias no próprio bairro. É a porta de entrada para serviços, benefícios e para o Cadastro Único.",
  },
  {
    id: "creas",
    termo: "CREAS (Centro de Referência Especializado de Assistência Social)",
    definicao:
      "Unidade pública que atende famílias e pessoas com direitos violados, como em casos de violência, abandono ou exploração.",
  },
  {
    id: "csv",
    termo: "CSV",
    definicao:
      "Arquivo de texto com os dados em colunas, que abre em planilhas como Excel e LibreOffice. Os arquivos deste site usam ponto e vírgula entre as colunas e vírgula nos decimais.",
  },
  {
    id: "dado-aberto",
    termo: "Dado aberto e agregado",
    definicao:
      "Dado publicado por um órgão público para qualquer pessoa usar. Agregado quer dizer que são totais e contagens: nenhum dado identifica uma pessoa.",
  },
  {
    id: "data-de-atualizacao",
    termo: "Data de atualização",
    definicao:
      "Dia em que o valor foi gravado ou alterado neste site, a partir da fonte oficial. Não é o período a que o número se refere.",
  },
  {
    id: "educacao-basica",
    termo: "Educação básica",
    definicao:
      "Reúne a educação infantil (creche e pré-escola), o ensino fundamental e o ensino médio, além de modalidades como a educação de jovens e adultos (EJA) e a educação profissional.",
  },
  {
    id: "estimativa-de-populacao",
    termo: "Estimativa de população",
    definicao:
      "Cálculo anual do IBGE do número de moradores de cada município nos anos em que não há censo. Por ser estimativa, pode diferir do número contado no censo seguinte.",
  },
  {
    id: "ideb",
    termo: "Ideb (Índice de Desenvolvimento da Educação Básica)",
    definicao:
      "Nota de 0 a 10 calculada pelo INEP a cada dois anos. Junta o aprendizado dos alunos no Saeb com a aprovação escolar. Quanto maior, melhor.",
  },
  {
    id: "indice-de-envelhecimento",
    termo: "Índice de envelhecimento",
    definicao:
      "Número de pessoas com 60 anos ou mais para cada 100 pessoas de 0 a 14 anos. Acima de 100, há mais idosos do que crianças e adolescentes.",
  },
  {
    id: "indisponivel",
    termo: "Indisponível",
    definicao:
      "A fonte não publicou o número daquele período ou publicou um valor que não pode ser usado. Não quer dizer zero.",
  },
  {
    id: "matricula",
    termo: "Matrícula",
    definicao:
      "Registro de um estudante em uma turma no Censo Escolar. O total de matrículas não é exatamente o número de pessoas estudando.",
  },
  {
    id: "periodo-de-referencia",
    termo: "Período de referência",
    definicao:
      "Ano ou mês a que o número se refere. Por exemplo, matrículas de 2025 contam a situação do Censo Escolar de 2025.",
  },
  {
    id: "razao-de-sexo",
    termo: "Razão de sexo",
    definicao:
      "Número de homens para cada 100 mulheres. Abaixo de 100, há mais mulheres do que homens.",
  },
  {
    id: "saeb",
    termo: "Saeb (Sistema de Avaliação da Educação Básica)",
    definicao:
      "Provas de português e matemática aplicadas pelo INEP a cada dois anos nas escolas. As notas entram no cálculo do Ideb.",
  },
  {
    id: "serie-historica",
    termo: "Série histórica",
    definicao:
      "Os valores de um mesmo indicador ao longo do tempo: por mês, por ano ou, no Ideb, a cada dois anos. Serve para ver se o número aumentou ou diminuiu.",
  },
  {
    id: "situacao-do-domicilio",
    termo: "Situação do domicílio (urbana ou rural)",
    definicao:
      "Classificação do IBGE que diz se o domicílio fica em área urbana ou rural, conforme os limites definidos para o Censo. Os números por área urbana e rural do site seguem essa classificação.",
  },
  {
    id: "suprimido",
    termo: "Suprimido",
    definicao:
      "A fonte não divulga o número para proteger o sigilo de pessoas, em geral quando ele é muito pequeno. Não quer dizer zero.",
  },
  {
    id: "taxas-de-rendimento",
    termo: "Taxas de rendimento escolar",
    definicao:
      "Mostram o que aconteceu com os alunos no fim do ano: aprovados, reprovados ou que abandonaram a escola. As três taxas somam 100%.",
  },
  {
    id: "unidade-basica-de-saude",
    termo: "Unidade básica de saúde (UBS)",
    definicao:
      "Posto ou centro de saúde do bairro, onde ficam as equipes de saúde da família. É o primeiro lugar de atendimento no SUS.",
  },
];

export const glossario: Termo[] = [...termosGerais, ...(IPS_PUBLICADO ? termosIps : [])].sort(
  (a, b) => a.termo.localeCompare(b.termo, "pt-BR"),
);
