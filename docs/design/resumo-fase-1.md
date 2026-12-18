# Redesenho, Fase 1: sistema de design

Direção aprovada na Fase 0: proposta A, "Caderno de dados" (`docs/design/direcao-visual.md`).
Esta fase não muda dados, banco nem CI. Só a aparência, a identidade e os componentes base.

## O que mudou

### Tokens num único arquivo

- `src/design/tokens.css` é o único arquivo com valores de cor, fonte, tamanho, espaço, borda, foco e movimento. `styles.css` e os componentes só usam `var(--…)`.
- O teste `src/test/tokens.test.ts` confere três coisas:
  - texto com contraste de pelo menos 4,5:1 sobre todos os fundos em que aparece;
  - foco e as nove cores de tema com pelo menos 3:1;
  - nenhum outro arquivo com cor literal. As exceções vêm explicadas no teste: a cor da barra do navegador, a página de erro de último recurso e as cores do Leaflet, que desenha com atributos SVG.
- As classes do Tailwind e do shadcn/ui (`bg-primary`, `text-muted-foreground`…) apontam para os mesmos tokens.

### Tipografia

- Source Serif 4 nos títulos e números grandes; Public Sans no texto, nas tabelas e nos controles.
- A escala de tamanhos é de 1,25, a partir de 16 px.
- As fontes são servidas do próprio domínio: o CSP `font-src 'self'` não mudou e nenhum pedido vai a terceiros.

### Identidade

- O nome "Dados Públicos Floriano/PI" passa a valer no título das páginas, no Open Graph, na marca do cabeçalho e do rodapé, na página de erro e na imagem de compartilhamento (`public/compartilhar.png`, gerada de novo).
- "Floriano em Foco" só aparece na nota histórica da página Sobre os dados, como pedido.
- O contato é o marcador `[PREENCHER]`, no rodapé e na página Sobre os dados, numa constante só (`CONTATO`, em `src/lib/site.ts`).

### Componentes base

Ficam em `src/components/`:

| Componente                                           | O que é                                                                                                                                                                                                                                                                                                                            |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cabecalho.tsx`                                      | Marca, páginas (Mapa, IPS, Sobre os dados, Glossário) e os nove temas. No celular, ficam num menu recolhível: o botão "Menu" tem `aria-expanded` e o menu fecha com Esc (o foco volta ao botão) e ao trocar de página. A partir de 1024 px, as páginas ficam ao lado da marca e os temas numa faixa logo abaixo, sem menu lateral. |
| `rodape.tsx`                                         | Crédito da UFPI, links dos dados e do projeto, e o contato. Tem a mesma posição em todas as páginas.                                                                                                                                                                                                                               |
| `marca.tsx`                                          | "Dados" em destaque, com "Públicos Floriano/PI" ao lado.                                                                                                                                                                                                                                                                           |
| `selos.tsx`                                          | Fonte (com link), atualização, limitação, suprimido, sem dado e exemplo. Cada um tem texto e ícone; a cor nunca é o único sinal.                                                                                                                                                                                                   |
| `dica.tsx`                                           | Abre com clique, toque ou Enter e fecha com Esc ou clique fora. Não depende de passar o mouse e o texto é lido pelo leitor de tela ao abrir.                                                                                                                                                                                       |
| `tema.tsx`                                           | Selo de tema com ícone, cor e nome. Os ícones e a cor ficam em `src/lib/temas.ts`.                                                                                                                                                                                                                                                 |
| `ui/button.tsx`                                      | Botões com alvo de 44 px e foco de 3 px, sem sombra.                                                                                                                                                                                                                                                                               |
| Abas, cartão de indicador, tabela, gráfico e estados | Os mesmos componentes de antes, com o visual novo.                                                                                                                                                                                                                                                                                 |

### Gráfico e títulos calculados

- `src/lib/titulos.ts` traz três regras, em ordem de prioridade.
  - **Mínimo legal:** só com a série completa, sem nenhum ano faltando. A frase diz "mais que o mínimo", "pelo menos o mínimo" ou em quantos anos o valor ficou abaixo.
  - **Maior ou menor valor da série:** exige pelo menos três valores, o último período com valor e nenhum empate no valor como aparece na tela.
  - **Variação entre os dois últimos valores:** "subiu", "caiu" ou "ficou em". Valores iguais na tela nunca viram "subiu" ou "caiu".
- Quando nenhuma regra se aplica, o título é neutro (o nome do indicador).
- Há 24 testes em `src/test/titulos.test.ts`, um para cada caso de cada regra.
- O único mínimo legal cadastrado é o do `siope_mde` (25%, Constituição, art. 212). O de remuneração do Fundeb não entrou porque mudou de 60% para 70% em 2021, e a regra só trata mínimos fixos em toda a série.
- O gráfico ganhou:
  - rótulo direto no último ponto;
  - linha de base no zero;
  - linha de referência rotulada ("mínimo legal: 25%");
  - subtítulo com unidade, lugar e período.
- O texto alternativo do SVG continua neutro e descritivo; o título calculado é o cabeçalho visível acima do gráfico.

### Guia visual interno

- Endereço: `/design`.
- Mostra cores, temas, tipografia, botões e foco, abas, selos, dica, cartões, gráfico com título calculado, tabela, aviso e os estados de carregamento, vazio e erro.
- Os números são reais, lidos do banco.
- A página fica fora do menu e do sitemap e tem `noindex, nofollow`.

### Acessibilidade

- O axe passa a usar também as regras da WCAG 2.2 AA e cobre duas páginas novas, `/indicadores/siope_mde` e `/design`.
- Links em texto corrido voltaram a ser sublinhados, porque o axe exige que não dependam só da cor.

## Novas dependências

| Pacote                                | Licença                       | Por quê                                                                                    |
| ------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------ |
| `@fontsource-variable/source-serif-4` | OFL-1.1 (fonte), MIT (pacote) | Fonte serifada escolhida na Fase 0, servida pelo próprio site. O arquivo latino tem 51 KB. |
| `@fontsource-variable/public-sans`    | OFL-1.1 (fonte), MIT (pacote) | Fonte sem serifa escolhida na Fase 0. O arquivo latino tem 27 KB.                          |

Os dois pacotes só trazem os arquivos das fontes e o CSS do `@font-face`, sem JavaScript. O navegador baixa apenas os subconjuntos de caracteres que a página usa.

## Capturas

Ficam em `docs/design/capturas/fase-1/`. Há versões para computador (1280 px) e celular (Pixel 7):

- `inicio-*`
- `indicador-siope-mde-*`
- `guia-visual-*`
- `menu-aberto-celular`

## Como testar

1. Rode `npm install`, `npm run dev` e abra `http://localhost:3000/`.
2. No celular, ou com a janela estreita:
   1. toque em "Menu";
   2. escolha um tema: o menu fecha e a aba do tema abre;
   3. reabra o menu e aperte Esc: o foco volta ao botão.
3. Na página do SIOPE (`/indicadores/siope_mde`), confira:
   - o título calculado acima do gráfico;
   - a linha "mínimo legal: 25%";
   - o rótulo do último valor;
   - os selos de fonte e de atualização.
4. Abra `/design` e percorra os componentes com Tab: o foco tem 3 px em todos.
5. Ative a redução de movimento no sistema e veja que nada anima.
6. Rode as verificações. Todas passaram nesta branch:
   - `npm test` (279 testes);
   - `npm run test:e2e`;
   - `npm run lint`;
   - `npm run typecheck`.

## O que falta (fases seguintes)

- **Fase 2, página inicial e navegação:**
  - a abertura nova (destaques, busca, "Perguntas que este painel responde");
  - a migalha de pão e o "voltar ao topo".
  - Até lá, a página inicial mostra os temas duas vezes: no cabeçalho e nas abas.
- **Fase 3:**
  - os selos de limitação na página de cada indicador, porque hoje a limitação aparece só no texto "Limitações";
  - a comparação com o Piauí e o Brasil.
- **Fase 5:**
  - a página de acessibilidade e o link para ela no rodapé;
  - o Lighthouse no celular.
- **Do mantenedor:** o contato definitivo, para trocar `[PREENCHER]`.
- **Fora do escopo:** o modo escuro (opcional, mais tarde).
