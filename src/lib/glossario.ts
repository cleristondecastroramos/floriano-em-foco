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
    id: "5g",
    termo: "5G",
    definicao:
      "Quinta geração da telefonia celular, mais rápida que o 4G. Só funciona com aparelho, plano e antena compatíveis.",
  },
  {
    id: "abstencao",
    termo: "Abstenção",
    definicao:
      "Eleitores aptos que não foram votar numa eleição. Inclui quem se mudou para outra cidade e ainda não transferiu o título.",
  },
  {
    id: "anatel",
    termo: "Anatel",
    definicao:
      "Agência Nacional de Telecomunicações, que regula internet, telefone e TV por assinatura. Recebe das empresas o número de contratos e linhas em cada município.",
  },
  {
    id: "atendimento-ambulatorial-sus",
    termo: "Atendimento ambulatorial pelo SUS",
    definicao:
      "Consultas, exames e procedimentos feitos sem internação e pagos pelo Sistema Único de Saúde (SUS).",
  },
  {
    id: "aterro-sanitario",
    termo: "Aterro sanitário",
    definicao:
      "Local preparado para receber o lixo sem contaminar o solo e a água, com impermeabilização, drenagem e tratamento do chorume. Lixões e aterros controlados não têm essas proteções e são considerados destino inadequado.",
  },
  {
    id: "banda-larga-fixa",
    termo: "Banda larga fixa",
    definicao:
      "Internet que chega a um endereço por cabo, fibra, rádio ou satélite, contratada com um provedor. Cada contrato conta como um acesso.",
  },
  {
    id: "bolsa-familia",
    termo: "Bolsa Família",
    definicao:
      "Programa do governo federal que transfere renda todo mês para famílias em situação de pobreza. Para receber, a família precisa estar no Cadastro Único.",
  },
  {
    id: "cadastro-central-de-empresas",
    termo: "Cadastro Central de Empresas (CEMPRE)",
    definicao:
      "Cadastro do IBGE com as empresas e outras organizações formais (com CNPJ), inclusive órgãos públicos e entidades sem fins lucrativos. Informa quantas existem em cada município, quantas pessoas trabalham nelas e quanto ganham. Mudou de método em 2022.",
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
    id: "coleta-seletiva",
    termo: "Coleta seletiva",
    definicao:
      "Coleta separada dos materiais recicláveis (papel, plástico, metal, vidro) e, às vezes, dos restos orgânicos, para que sejam reaproveitados.",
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
    id: "despesa-liquidada",
    termo: "Despesa liquidada",
    definicao:
      "Gasto público já reconhecido: o serviço foi prestado ou o bem foi entregue, e a prefeitura confirmou que deve pagar. Pode ainda não ter sido pago. É a medida usada nos indicadores de gasto por área.",
  },
  {
    id: "educacao-basica",
    termo: "Educação básica",
    definicao:
      "Reúne a educação infantil (creche e pré-escola), o ensino fundamental e o ensino médio, além de modalidades como a educação de jovens e adultos (EJA) e a educação profissional.",
  },
  {
    id: "eleitor-apto",
    termo: "Eleitor apto",
    definicao:
      "Pessoa com título de eleitor válido no município, que pode votar na eleição. Não é o mesmo que morador: o título fica onde a pessoa se cadastrou.",
  },
  {
    id: "estimativa-de-populacao",
    termo: "Estimativa de população",
    definicao:
      "Cálculo anual do IBGE do número de moradores de cada município nos anos em que não há censo. Por ser estimativa, pode diferir do número contado no censo seguinte.",
  },
  {
    id: "fibra-optica",
    termo: "Fibra óptica",
    definicao:
      "Cabo que leva a internet por luz. É a tecnologia mais rápida e estável para internet fixa.",
  },
  {
    id: "foco-de-queimada",
    termo: "Foco de queimada",
    definicao:
      "Ponto de fogo na vegetação visto por um satélite, porque está bem mais quente que o terreno em volta. Um incêndio grande pode aparecer como vários focos, e uma queimada pequena ou sob nuvens pode não aparecer.",
  },
  {
    id: "fundeb",
    termo: "FUNDEB",
    definicao:
      "Fundo que reúne parte dos impostos de estados e municípios, com complemento da União, e redistribui o dinheiro conforme o número de alunos da educação básica. Pelo menos 70% dele deve pagar os profissionais da educação.",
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
    id: "mde",
    termo: "MDE (Manutenção e Desenvolvimento do Ensino)",
    definicao:
      "Gastos que contam para o mínimo constitucional da educação: salários de professores, construção e reforma de escolas, material e transporte escolar, entre outros. O município tem de aplicar nisso pelo menos 25% das receitas de impostos.",
  },
  {
    id: "perdas-de-agua",
    termo: "Perdas de água",
    definicao:
      "Água tratada que entra na rede e não chega ao consumidor, por vazamentos, ligações clandestinas ou falhas de medição.",
  },
  {
    id: "periodo-de-referencia",
    termo: "Período de referência",
    definicao:
      "Ano ou mês a que o número se refere. Por exemplo, matrículas de 2025 contam a situação do Censo Escolar de 2025.",
  },
  {
    id: "pib",
    termo: "PIB (Produto Interno Bruto)",
    definicao:
      "Soma do valor de tudo o que foi produzido num lugar durante o ano, descontado o que foi gasto para produzir. O IBGE calcula o PIB de cada município com cerca de dois anos de atraso.",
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
    id: "satelite-de-referencia",
    termo: "Satélite de referência",
    definicao:
      "Satélite que o INPE usa para contar os focos de queimada sempre do mesmo jeito, ano após ano. Desde 2002 é o AQUA, da NASA. Por isso os números servem para comparar anos, mas mostram só uma parte das queimadas.",
  },
  {
    id: "serie-historica",
    termo: "Série histórica",
    definicao:
      "Os valores de um mesmo indicador ao longo do tempo: por mês, por ano ou, no Ideb, a cada dois anos. Serve para ver se o número aumentou ou diminuiu.",
  },
  {
    id: "sinisa",
    termo: "SINISA",
    definicao:
      "Sistema Nacional de Informações em Saneamento Básico, do Ministério das Cidades. Reúne dados de água, esgoto, lixo e drenagem informados pelas empresas de saneamento e pelas prefeituras. Substituiu o SNIS a partir dos dados de 2023.",
  },
  {
    id: "siope",
    termo: "SIOPE",
    definicao:
      "Sistema do FNDE em que estados e municípios declaram quanto arrecadam e gastam com educação. O FNDE calcula a partir disso se os mínimos legais foram cumpridos.",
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
    id: "tse",
    termo: "TSE (Tribunal Superior Eleitoral)",
    definicao:
      "Tribunal que organiza as eleições no Brasil e publica, como dados abertos, o número de eleitores, de votos e de abstenções de cada município.",
  },
  {
    id: "unidade-basica-de-saude",
    termo: "Unidade básica de saúde (UBS)",
    definicao:
      "Posto ou centro de saúde do bairro, onde ficam as equipes de saúde da família. É o primeiro lugar de atendimento no SUS.",
  },
  {
    id: "unidade-local",
    termo: "Unidade local",
    definicao:
      "Endereço onde uma empresa ou organização funciona. Uma empresa com duas lojas na mesma cidade tem duas unidades locais.",
  },
  {
    id: "valor-adicionado-bruto",
    termo: "Valor adicionado bruto",
    definicao:
      "Valor que cada atividade (agropecuária, indústria, serviços, administração pública) acrescenta à economia: o que produziu menos o que consumiu para produzir. É a base do PIB.",
  },
  {
    id: "zona-eleitoral",
    termo: "Zona eleitoral",
    definicao:
      "Área atendida por um cartório eleitoral. Um município pode ter mais de uma zona, e uma zona pode atender mais de um município.",
  },
];

export const glossario: Termo[] = [...termosGerais, ...(IPS_PUBLICADO ? termosIps : [])].sort(
  (a, b) => a.termo.localeCompare(b.termo, "pt-BR"),
);
