# Redesenho, Fase 2: página inicial e navegação

A direção é a proposta A, "Caderno de dados" (`docs/design/direcao-visual.md`). Esta fase não muda dados, banco nem CI. Uma dependência saiu: `@radix-ui/react-tabs`, que só servia às abas antigas.

## O que mudou

### Página inicial (`/`)

- **Faixa** com o nome ("**Dados** Públicos Floriano/PI") e uma frase sobre o propósito.
- **Busca de indicadores** pelo nome, pela descrição, pela unidade e pelo tema.
  - Não diferencia acentos nem maiúsculas.
  - Os resultados aparecem enquanto se digita, e uma região `role="status"` anuncia quantos foram encontrados.
  - Sem JavaScript, o formulário envia `?busca=` e o servidor mostra os mesmos resultados. O endereço pode ser compartilhado.
- **"Floriano em números"**: seis destaques, um por tema, nunca dois do mesmo tema. Cada um traz o valor, a variação, o período e a fonte com link.
  - A escolha dos indicadores é editorial: lista `DESTAQUES` em `src/lib/inicio.ts`, para revisão do mantenedor.
  - O texto de variação vem de `regraVariacao` (`src/lib/titulos.ts`), já testada: "Subiu de 64.393 pessoas em 2025 para 64.614 pessoas em 2026".
  - Sem valor anterior publicado, o destaque diz isso e não afirma nada.
  - Indicador ausente, sem valor ou de exemplo não aparece.
- **Temas**: os nove temas, cada um com ícone, nome e número de indicadores, mais o acesso direto ao **mapa** e ao **IPS**.
- **"Perguntas que este painel responde"**: oito perguntas reais, cada uma levando aos indicadores que a respondem. A pergunta só aparece se todos os indicadores dela existem.

### Página do tema (`/?eixo=`)

- As abas foram retiradas, porque repetiam os temas do cabeçalho.
- `/?eixo=educacao` agora é a página do tema, com:
  - trilha de navegação;
  - título e número de indicadores;
  - os cartões do tema;
  - título e descrição próprios no `<head>`.
- Os endereços antigos continuam valendo. A página de cada eixo em endereço próprio fica para a Fase 3.
- O cabeçalho só marca um tema como atual na página dele; a página inicial não marca nenhum.

### Navegação

- **Trilha de navegação** (`src/components/trilha.tsx`): `Início › Tema › Indicador`, ou `Início › Índice de Progresso Social › Indicador` nos indicadores do IPS. Está no tema, no indicador, no IPS, no mapa, no glossário, em Sobre os dados, em Situação, em Metodologia e em Privacidade. Ela substitui os links "Voltar aos indicadores".
- **"Voltar ao topo"** no fim de toda página, na mesma posição, antes do rodapé. O link leva o foco ao cabeçalho, e a rolagem só é suave para quem não pediu movimento reduzido.
- O menu do celular continua como na Fase 1: recolhível, fecha com Esc e fecha ao navegar.

### Rodapé

- Entram **"Fontes e licenças"** (`/fontes#lista-fontes`) e **"Dicionário de dados"** (`docs/dicionario-de-dados.md` no repositório público).
- Continuam: Sobre os dados, Situação dos dados, Metodologia, Glossário, Privacidade, contato e crédito da UFPI.

### Guia `/design`

- O exemplo de abas deu lugar à trilha e aos cartões de tema.

## Capturas

As capturas estão em `docs/design/capturas/fase-2/`, todas no computador (1280 px) e no celular (Pixel 7):

| Tela                    | Arquivos                 |
| ----------------------- | ------------------------ |
| Início, página inteira  | `inicio-*.jpg`           |
| Busca por "matriculas"  | `busca-*.jpg`            |
| Página do tema Educação | `tema-educacao-*.jpg`    |
| Indicador com a trilha  | `indicador-trilha-*.jpg` |

## Como testar

- `npm test`: 287 testes. `src/test/inicio.test.ts` cobre:
  - destaques e perguntas disponíveis;
  - contagem por tema;
  - busca sem acentos, com todas as palavras e ordem por nome.
- `npm run test:e2e`: 98 testes passam, 6 são pulados, desktop e celular, com axe WCAG 2.2 AA. `e2e/navegacao.spec.ts` cobre:
  - destaques de temas diferentes;
  - pergunta que leva ao indicador;
  - tema, trilha e indicador;
  - busca com e sem JavaScript;
  - voltar ao topo.
- À mão:
  - digitar "bolsa familia" na busca;
  - abrir `/?busca=agua` com o JavaScript desligado;
  - navegar pelo teclado da faixa até o rodapé.

## O que falta

- **Fase 3**: páginas próprias de tema e de indicador. Os temas ainda usam `/?eixo=`.
- A lista de destaques e as perguntas são escolhas editoriais e esperam a revisão do mantenedor.
- O contato continua `[PREENCHER]`.
- A faixa da página inicial ocupa a largura do conteúdo (1120 px), não a tela inteira.
