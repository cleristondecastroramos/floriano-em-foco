# Pesquisa de referências e diretrizes (Fase 0 do redesenho)

Base para a nova interface do **Dados Públicos Floriano/PI**. Páginas lidas em 18/12/2026; as
URLs são as páginas oficiais consultadas. Citações curtas, só para identificar o trecho.

## 1. Referências

### Brasileiras

#### IBGE Cidades: Floriano

https://cidades.ibge.gov.br/brasil/pi/floriano/panorama (lida no navegador: a página recusa
leitura automática).

- **O que funciona:**
  - caminho "Brasil / Piauí / Floriano" sempre visível, com "Selecionar local";
  - cada número vem com o ano entre colchetes, colado ao rótulo ("População estimada [2026]");
  - comparação por posição em três escalas: no país, no estado e na região imediata;
  - frase de leitura em texto corrido acima do mapa ("Em 2022, a população era de…").
- **O que não funciona:**
  - blocos densos, com fonte pequena e rótulos em caixa alta;
  - o mapa e o "ranking" chamam mais atenção que o próprio número;
  - fonte e limitação ficam fora da primeira tela.
- **O que adaptar:**
  - o ano colado ao rótulo de cada número;
  - a frase de leitura gerada a partir dos dados, nunca escrita à mão;
  - a comparação com o Piauí e o Brasil quando a fonte publicar.

#### QEdu: Floriano

https://qedu.org.br/municipio/2203909-floriano (lida no navegador).

- **O que funciona:**
  - navegação lateral por tema ("Resultados educacionais", "Ideb", "Fluxo Escolar");
  - um seletor de rede (pública, municipal, estadual…) que muda os números no lugar;
  - "Como é calculado o Ideb?" ao lado do número;
  - variação em pontos entre edições ("-8pts", "+12pts");
  - a fonte em cada bloco ("Fonte: Saeb/Ideb, Inep - 2025").
- **O que não funciona:**
  - um aviso promocional em janela cobre a página ao abrir;
  - há publicidade;
  - o farol de cores (verde, amarelo, laranja e vermelho) depende de uma meta externa explicada em letra miúda;
  - muitas abas roláveis lado a lado.
- **O que adaptar:**
  - a explicação do cálculo ao lado do número;
  - a variação com unidade explícita (pontos percentuais, não "%");
  - nada de janelas que cubram o conteúdo.

#### Instituto Água e Saneamento: Floriano

https://www.aguaesaneamento.org.br/municipios-e-saneamento/pi/floriano

- **O que funciona:**
  - um resumo "O que você precisa saber" em tópicos simples no alto;
  - município, estado e país lado a lado em cada indicador;
  - "Fonte:" com o ano no fim de cada bloco;
  - lacunas ditas com todas as letras ("não enviou informações");
  - CSV em cada bloco.
- **O que não funciona:**
  - jargão sem explicação ("DMAPU", "índice de hidrometração");
  - "MUNICÍPIO: ?" no lugar de um estado vazio claro;
  - página muito longa;
  - anos diferentes (SINISA 2024 e Censo 2022) no mesmo cartão sem aviso.
- **O que adaptar:**
  - o resumo em linguagem simples no topo de cada eixo;
  - o estado vazio que diz **quem** não informou e **em que ano**.

#### Atlas do Desenvolvimento Humano no Brasil

https://www.atlasbrasil.org.br/

- **Não avaliado:** o certificado de segurança do site estava vencido em 18/12/2026, e o navegador não abriu a página. Fica para reavaliar.

### Internacionais

#### Census Reporter (EUA)

https://censusreporter.org/profiles/16000US3651000-new-york-ny/ e https://censusreporter.org/about/

- **O que funciona:**
  - números de destaque no topo com a pesquisa e o ano ("ACS 2024 1-year");
  - margem de erro ao lado de cada número;
  - comparação escrita em palavras, com o território de referência nomeado ("about 20 percent higher than…").
- **O que não funciona:**
  - a comparação "New York" é ambígua (cidade ou estado?);
  - a margem de erro aparece duas vezes (no texto e ao passar o mouse).
- **O que adaptar:** a comparação em palavras simples, sempre com o nome do território ("maior que a do Piauí"), calculada a partir dos dados.

#### Our World in Data

https://ourworldindata.org/grapher/life-expectancy e https://ourworldindata.org/faqs

- **O que funciona:**
  - bloco "What you should know about this data" com as ressalvas e o motivo de cada uma;
  - "Last updated" e "Next expected update" explícitos;
  - citação pronta e download de CSV com metadados em cada gráfico.
- **O que não funciona:**
  - as ressalvas ficam abaixo do gráfico e de muito texto técnico;
  - a ferramenta de gráficos não é de uso livre (só a ideia de leiaute serve).
- **O que adaptar:** "O que saber sobre este dado" em até três tópicos **antes** do gráfico, com a próxima atualização prevista.

#### OMS: dados por país (data.who.int)

https://data.who.int/countries/076 (página do Brasil; a OMS não tem páginas por município).

- **O que funciona:**
  - quatro números-chave no topo, cada um com o ano;
  - cada indicador tem definição curta, "Download data" e nota sobre modelagem ao lado.
- **O que não funciona:**
  - erros de rótulo (indicadores diferentes com o mesmo código, ano "20222");
  - a data de extração é mais antiga que o dado mostrado;
  - licença não comercial.
- **O que adaptar:** definição em uma frase junto do número, e um aviso quando os anos dos destaques forem diferentes entre si.

#### ONS: Explore local statistics (Reino Unido)

https://www.ons.gov.uk/explore-local-statistics/ e as páginas de indicador e de área

- **O que funciona:**
  - três escolhas separadas: área, indicador e visão (mapa, linha, barra ou tabela);
  - o título do gráfico diz a unidade, a geografia e o ano numa linha;
  - "About these estimates" e o link de metodologia ao lado dos dados;
  - licença aberta declarada.
- **O que não funciona:**
  - a comparação com o território maior não vem ligada por padrão;
  - sem JavaScript, os gráficos ficam vazios.
- **O que adaptar:**
  - mapa, gráfico e tabela como visões do mesmo dado;
  - a tabela gerada no servidor, legível sem JavaScript (o site já faz isso).

### Síntese: o que levar para o projeto

1. **Número com contexto:** valor, unidade, período, variação e fonte juntos (IBGE Cidades, Census Reporter, OMS).
2. **"O que saber" antes do gráfico,** com no máximo três ressalvas, cada uma com o motivo (OWID, regulador britânico).
3. **Estado vazio explícito,** dizendo quem não informou e quando (IAS), nunca "?" ou zero.
4. **Comparação com o Piauí e o Brasil** quando a fonte publicar, escrita em palavras (Census Reporter, IAS).
5. **Mapa, gráfico e tabela como visões do mesmo dado** (ONS).
6. **Nada de publicidade, janelas sobre o conteúdo ou faróis de cor sem texto** (lição do QEdu).

## 2. Diretrizes

### Regulador de estatísticas do Reino Unido (OSR), painéis

Guia "Regulatory guidance: Dashboards", de 21/08/2025:
https://osr.statisticsauthority.gov.uk/guidance/regulatory-guidance-dashboards/ (seções 2 a 6).

Requisitos mínimos de um painel:

- links claros e visíveis para a fonte dos dados e para quem os produz;
- a situação da estatística à vista (por exemplo, se é estatística oficial);
- pontos fortes e limitações de forma "clara, concisa e destacada";
- informação sobre revisões e correções;
- o calendário de atualização, a data da última atualização e os links para outros formatos;
- um plano de manutenção, atualização e desativação;
- o contato da equipe.

Sobre as ressalvas:

- em três camadas, com a mais importante em mais destaque;
- nada de avisos vagos como "use com cautela";
- um erro conhecido ganha aviso na primeira tela.

Também pede:

- uma declaração de acessibilidade;
- os dados disponíveis por outros meios (download).

### WCAG 2.2: critérios novos em A e AA

https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/

| Critério                     | Nível | O que exige                                                                                |
| ---------------------------- | ----- | ------------------------------------------------------------------------------------------ |
| 2.4.11 Foco não encoberto    | AA    | o elemento com foco não pode ficar totalmente escondido, por exemplo por um cabeçalho fixo |
| 2.5.7 Movimentos de arrastar | AA    | toda ação de arrastar tem uma alternativa de um clique, como no mapa                       |
| 2.5.8 Tamanho do alvo        | AA    | área de toque de pelo menos 24 × 24 px (CSS) ou espaçamento equivalente                    |
| 3.2.6 Ajuda consistente      | A     | a ajuda e o contato aparecem na mesma ordem relativa em todas as páginas                   |
| 3.3.7 Entrada redundante     | A     | não pedir de novo o que o usuário já informou                                              |
| 3.3.8 Autenticação acessível | AA    | não se aplica: o site não tem login                                                        |

Continuam valendo os critérios da 2.1: contraste de 4,5:1 para texto e 3:1 para elementos gráficos, nada só por cor, teclado completo.

### Guias de visualização de governo

**Analysis Function do governo britânico, gráficos:**
https://analysisfunction.civilservice.gov.uk/policy-store/data-visualisation-charts/

- Título principal mais um subtítulo estatístico (dado, geografia, período), em texto, não dentro da imagem.
- Alternativa em texto ou tabela logo abaixo do gráfico.
- Fonte nomeando o conjunto de dados, com link.
- Download com tipo e tamanho do arquivo.
- Rótulos diretos, texto sempre na horizontal, separador de milhar.
- Anotações curtas e perto do dado.
- No máximo umas dez linhas de grade, claras.
- Barras sempre a partir de zero.

**Analysis Function do governo britânico, cores:**
https://analysisfunction.civilservice.gov.uk/policy-store/data-visualisation-colours-in-charts/

- Elementos gráficos com contraste de 3:1, e texto de 4,5:1 mesmo dentro do gráfico.
- Cor nunca como único meio.
- Nunca escrever "a linha verde".
- Rotular as linhas em vez de usar legenda.
- No máximo quatro séries por gráfico.
- A mesma cor para a mesma série em todos os gráficos.
- Fundo branco.
- Escala sequencial só quando indispensável.

**ONS, manual de visualização:**
https://service-manual.ons.gov.uk/data-visualisation/guidance/chart-text,
…/annotations e …/tables

- Título com a principal tendência, em voz ativa, com até 15 palavras.
- Subtítulo na ordem medida, geografia e período.
- Texto alternativo de 100 a 200 caracteres.
- Anotação de até cerca de 50 caracteres, perto do ponto.
- Tabelas em HTML, sem células mescladas, números alinhados à direita, hífen para dado faltante e destaque nunca só por cor.

**Adaptações deste projeto** (regras que já existem no `CLAUDE.md`):

- o valor suprimido aparece como "suprimido", e não com hífen;
- o dado faltante aparece como "sem dado", explicado;
- o eixo dos gráficos de linha também começa em zero.

## 3. O que já está bom no site atual (manter)

- Fonte, período e data de atualização em cada indicador.
- Tabela com todos os valores e descrição em texto em cada gráfico.
- CSV, "suprimido" explícito e página de situação dos dados.
- Testes com axe e Playwright.
- Gráfico em SVG próprio, com o eixo em zero e a linha interrompida onde falta dado.

## 4. O que muda com o redesenho

- **Identidade:** "Dados Públicos Floriano/PI", com marca própria.
- **Leitura:** título que enuncia a conclusão, quando o dado sustenta, e bloco "O que saber".
- **Página inicial:** números de destaque com variação, busca e perguntas reais.
- **Gráficos:** rótulos diretos, anotações e destaque sincronizado entre gráfico e tabela.
- **Interface:** tokens únicos em um arquivo, tipografia própria e cor por eixo.
