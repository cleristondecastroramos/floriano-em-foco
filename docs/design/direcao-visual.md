# Direção visual: duas propostas (Fase 0 do redesenho)

Duas direções para o **Dados Públicos Floriano/PI**, seguindo `docs/design/pesquisa.md`.

- **Maquete navegável:** `docs/design/propostas.html`.
- **Capturas de tela:** `docs/design/capturas/`.
- **Números da maquete:** são reais, lidos do banco em 18/12/2026 (população estimada, matrículas, famílias no Cadastro Único, abstenção e a série do SIOPE). Nenhum foi inventado.

## O que vale para as duas

### Cores dos eixos

As nove cores são as mesmas nas duas propostas, porque a identidade do eixo não depende da direção. Foram calculadas e conferidas por script:

- **contraste:** pelo menos **3,28:1** com os três fundos usados (branco, papel e papel escuro), o mínimo da WCAG para elementos gráficos;
- **daltonismo:** distância de cor ΔE ≥ 12,8 entre quaisquer dois eixos, com protanopia, deuteranopia e tritanopia simuladas.

| Eixo               | Cor       | Contraste no branco | Uso                                               |
| ------------------ | --------- | ------------------- | ------------------------------------------------- |
| Saúde              | `#B03124` | 6,3:1               | régua do eixo, linha do gráfico, marcador do mapa |
| Educação           | `#336BC9` | 5,1:1               |                                                   |
| Assistência social | `#BA4671` | 5,0:1               |                                                   |
| Economia           | `#A87828` | 3,9:1               | só em elemento gráfico, nunca em texto pequeno    |
| Saneamento         | `#358EAD` | 3,7:1               | só em elemento gráfico, nunca em texto pequeno    |
| Meio ambiente      | `#26803D` | 5,0:1               |                                                   |
| Conectividade      | `#4F26A7` | 9,7:1               |                                                   |
| Participação       | `#8B3691` | 6,9:1               |                                                   |
| Contexto           | `#45433D` | 9,9:1               |                                                   |

Regras de uso:

- A cor do eixo **nunca aparece sozinha:** vem sempre com o nome do eixo e um ícone.
- Texto sobre fundo colorido usa a tinta escura ou o branco, conforme o contraste.
- Num mesmo gráfico há **no máximo quatro séries**, rotuladas na ponta da linha.

### Tipografia

Todas as fontes são livres (SIL Open Font License 1.1) e ficarão hospedadas no próprio site, via pacotes `@fontsource`, sem chamar servidores de terceiros. Licenças conferidas nos repositórios oficiais:

| Fonte                     | Licença                              | Fonte da licença                                                    |
| ------------------------- | ------------------------------------ | ------------------------------------------------------------------- |
| Source Serif 4            | OFL-1.1                              | https://github.com/adobe-fonts/source-serif/blob/release/LICENSE.md |
| Public Sans               | OFL-1.1 (derivada da Libre Franklin) | https://github.com/uswds/public-sans/blob/develop/LICENSE.md        |
| IBM Plex Sans e Plex Mono | OFL-1.1                              | https://github.com/IBM/plex/blob/master/LICENSE.txt                 |

Os números usam algarismos tabulares (`font-variant-numeric: tabular-nums`), para que as colunas se alinhem.

### Componentes nas duas propostas

- Cabeçalho com a marca, a busca (atalho `/`) e o menu em gaveta no celular.
- Número de destaque com valor, unidade, variação com sentido em texto ("221 pessoas a mais que em 2025"), período e fonte.
- Selo de fonte (com link para o produtor) e selo de limitação.
- Bloco "O que saber sobre este dado".
- Gráfico com rótulo direto, linha de referência rotulada, anotação curta e título que enuncia a conclusão. O título é **calculado**: no exemplo, "acima do mínimo de 25% em todos os anos desde 2008" só aparece porque o menor valor da série (25,01% em 2015) é maior que 25.
- Tabela acessível com destaque sincronizado: passar o mouse ou o foco num ponto destaca a linha da tabela, e vice-versa.
- Rodapé com fontes, licenças, dicionário, situação dos dados, contato e crédito à UFPI.
- Foco visível em todos os controles e alvos de toque de pelo menos 44 px.
- Transições de 150 ms, desligadas com `prefers-reduced-motion`.

## Proposta A: "Caderno de dados" (editorial) — **recomendada**

Inspiração: publicações de dados, como cadernos de jornal e o IBGE Cidades em versão editorial.

- **Paleta:**

  | Papel            | Cor       | Contraste   |
  | ---------------- | --------- | ----------- |
  | Fundo (papel)    | `#FBF9F4` |             |
  | Tinta            | `#1D1F1E` | 15,8:1      |
  | Texto secundário | `#5C5A54` | 6,6:1       |
  | Principal        | `#0B4F6C` | 8,5:1       |
  | Destaque         | `#A4471A` | 5,7:1       |
  | Réguas           | `#CFC9BC` | decorativas |

  O principal é um azul-petróleo, lembrando o rio Parnaíba. O destaque é terracota, para anotações e o ponto atual do gráfico.

- **Tipografia:** Source Serif 4 nos títulos e nos números grandes, Public Sans no texto, nas tabelas e nos controles. Escala 1,25: 14, 16, 20, 25, 31, 39 e 49 px.
- **Forma:**
  - réguas finas no lugar de caixas;
  - cantos de 2 px;
  - sem sombras;
  - eixos em lista com régua colorida, não em grade de cartões;
  - números grandes em serifa, rótulo em versalete.
- **Marca:** "Dados" em serifa, grande e em negrito, na cor principal; "Públicos" e "Floriano/PI" menores, em Public Sans, empilhados ao lado.
- **Vantagens:**
  - foge da cara de "painel de software";
  - lê como uma publicação, o que combina com conselhos e escolas;
  - números grandes e legíveis;
  - o ritmo editorial aceita bem resumos em texto.
- **Riscos:**
  - a serifa em tamanhos pequenos cansa, por isso fica só nos títulos e números grandes;
  - o fundo papel exige conferir o contraste de cada cor nele (já conferido acima).

## Proposta B: "Instrumento público" (institucional e técnico)

Inspiração: portais oficiais de estatística (ONS, IBGE) e painéis de serviço público.

- **Paleta:**

  | Papel            | Cor       | Contraste |
  | ---------------- | --------- | --------- |
  | Fundo            | `#FFFFFF` |           |
  | Tinta            | `#16181B` | 17,8:1    |
  | Texto secundário | `#55595F` | 7,1:1     |
  | Principal        | `#0D5C3F` | 8,0:1     |

  O principal é um verde institucional. O destaque é amarelo-sinal `#F5C242`, que **nunca** aparece como texto: só como marcador, fundo de texto escuro (10,7:1) e anel de foco. A barra superior é escura (`#16181B`).

- **Tipografia:** IBM Plex Sans em tudo e IBM Plex Mono nos números grandes e nas tabelas. Escala 1,2: 14, 16, 19, 23, 28 e 33 px.
- **Forma:**
  - grade rígida, com o menu dos eixos na lateral no computador e em gaveta no celular;
  - números de destaque numa tabela de quatro células com bordas finas;
  - cantos retos;
  - marcadores amarelos no dado selecionado.
- **Marca:** "DADOS" em caixa alta, Plex Sans Bold, com um bloco amarelo sob a palavra; "Públicos · Floriano/PI" em seguida, na mesma linha.
- **Vantagens:**
  - aparência de serviço oficial e confiável;
  - a lateral ajuda quem navega muito entre eixos;
  - a fonte monoespaçada deixa as colunas de números perfeitas.
- **Riscos:**
  - pode parecer frio ou "técnico demais" para moradores;
  - a fonte monoespaçada ocupa mais largura no celular;
  - a barra escura com amarelo lembra sinalização, e precisa de dosagem.

## Recomendação

**Proposta A, "Caderno de dados".** O público principal (conselhos, escolas, moradores) lê melhor um material com cara de publicação do que de sistema. A tipografia em serifa nos números dá identidade sem decoração. As réguas finas atendem ao pedido de "linhas finas em vez de caixas pesadas".

Da proposta B, vale aproveitar duas coisas:

- a **lateral de eixos** no computador, nas páginas de eixo;
- os **números monoespaçados** só nas tabelas, se você preferir.

## Decisões do mantenedor (18/12/2026)

1. **Direção: proposta A, "Caderno de dados",** como está na maquete, **sem** o menu lateral da B.
   - Temas em lista, com a navegação por eixo no cabeçalho; no celular, em menu recolhível.
   - Paleta: papel `#FBF9F4`, azul-petróleo `#0B4F6C` e terracota `#A4471A`, com a tinta e os neutros da proposta A.
   - Fontes: Source Serif 4 (títulos e números grandes) e Public Sans (texto, tabelas e controles).
   - Cores dos nove temas: as da tabela acima, já validadas.
2. **Nome:** "Dados Públicos Floriano/PI" em todo o site. "Floriano em Foco" sai do site e fica só numa nota histórica na página Sobre ("o projeto de extensão começou com o nome Floriano em Foco"). O repositório mantém o nome atual por enquanto.
3. **Endereço:** continua `floriano-em-foco.vercel.app`. Se o domínio mudar um dia, o endereço antigo redireciona com 301.
4. **Contato:** o rodapé e a página Sobre usam o marcador `[PREENCHER]` até o mantenedor decidir.
5. **Títulos calculados:** um título de gráfico só afirma o que os dados sustentam, e cada regra de texto tem teste automatizado.
