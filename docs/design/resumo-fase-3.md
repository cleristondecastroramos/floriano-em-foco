# Redesenho, Fase 3: páginas de tema e de indicador

A direção continua a proposta A, "Caderno de dados" (`docs/design/direcao-visual.md`). Esta fase não muda o banco, o CI nem as dependências. A ficha do indicador lê três colunas que já existiam e já tinham leitura pública: `indicadores.formula`, `fontes.periodicidade` e `fontes.licenca`.

## O que mudou

### Página de cada tema (`/temas/<tema>`)

- Cada tema tem endereço próprio e estável: `/temas/saude`, `/temas/assistencia-social` etc.
- `/?eixo=saude` responde com redirecionamento permanente (301) para `/temas/saude`, para os links já compartilhados continuarem valendo. Tema inexistente dá 404.
- A página abre com:
  - um **resumo em linguagem simples**, que diz o que os números cobrem e de onde vêm, sem tirar conclusões. O texto é editorial (`RESUMOS_DOS_EIXOS` em `src/lib/temas.ts`) e precisa da revisão do mantenedor;
  - uma linha **calculada**: quantos indicadores, de quantas fontes, e a data da atualização mais recente;
  - os **principais indicadores**: dois ou três por tema, com o valor, a variação calculada por `regraVariacao`, o período, a data de atualização e a fonte. A escolha é editorial (`PRINCIPAIS_DOS_EIXOS`), para revisão. Só aparecem os que têm valor publicado;
  - os **outros indicadores**, nos cartões de sempre;
  - um link para comparar indicadores do tema.
- O cabeçalho marca o tema atual, e o sitemap ganha as nove páginas de tema.

### Página do indicador (`/indicadores/<código>`)

A página já tinha valor atual, série, "como ler", limitações, fonte, data de atualização, tabela e CSV. Entraram:

- **Filtro de período** na URL (`?de=2010&ate=2020`), para compartilhar a mesma vista.
  - Dois seletores de ano. O gráfico, a tabela e o CSV seguem o período escolhido, e uma região `role="status"` diz qual é.
  - Anos fora da série são ajustados para o primeiro ou o último ano, e "de" maior que "até" é invertido.
  - Com recorte, o **título calculado é substituído pelo título descritivo**. O título calculado falaria do recorte como se fosse a série toda ("o menor valor da série, que começa em 2010").
  - Sem JavaScript, o formulário envia os anos pela URL.
- **Ficha do indicador**: fórmula, unidade, território com código IBGE, periodicidade na fonte, fonte, licença e data de atualização.
- **Comparação**: o painel ainda não tem valores do Piauí, do Brasil nem de municípios de referência, e a página diz isso por extenso. Quando há valores por bairro ou área, a página aponta para a tabela que já existia, e há um link para comparar com outro indicador de Floriano.
- **Citação sugerida** para as fontes que não exigem um texto próprio: produtor, conjunto de dados, endereço da fonte e da página do painel, e "Acesso em: [data da consulta]". O MapBiomas continua com a citação exigida pela fonte.

### Comparar indicadores (`/comparar`)

- Página nova, com até quatro indicadores escolhidos na URL (`?indicadores=a,b`).
- Cada indicador tem o **próprio gráfico**, com a sua escala e unidade. Os indicadores não vão para o mesmo gráfico, porque unidades diferentes no mesmo eixo enganam. A página explica isso.
- A **tabela por período** junta os valores quando os indicadores têm a mesma periodicidade. Se ela for diferente (mês, ano, dois anos), a página diz que os períodos não se alinham.
- A tabela **por área dentro de Floriano** mostra área urbana, rural e bairros, com o valor mais recente e o período no cabeçalho de cada coluna. Entram só os indicadores que têm esse detalhe.
- "Sem dado" e "suprimido" aparecem por extenso, nunca como zero.
- Código inválido no endereço é ignorado, e a página avisa.
- Funciona sem JavaScript: o formulário envia a lista atual e o indicador novo.

### Busca global

- Campo de busca no cabeçalho, em todas as páginas menos a inicial, que já tem a busca principal. No celular, fica dentro do menu.
- **Atalho Ctrl+K** (⌘K no Mac). Nas páginas internas, leva ao campo do cabeçalho, abrindo o menu no celular. Na página inicial, leva ao campo principal. O atalho usa tecla modificadora, então não dispara ao digitar (WCAG 2.1.4). Os campos declaram `aria-keyshortcuts`.
- A busca leva a `/?busca=`, que mostra os resultados com ou sem JavaScript.

### Navegação e guia

- "Comparar" entra no menu principal.
- A trilha leva às páginas de tema (`Início › Educação › Matrículas…`).
- O guia `/design` ganhou o filtro de período, a ficha e os chips da comparação.

### Correções encontradas no caminho

- A citação com endereço longo fazia a página do indicador rolar para os lados no celular. Agora ela quebra a linha.
- Ao adicionar dois indicadores em sequência rápida, a comparação perdia o primeiro, porque a página ainda carregava a série anterior. A lista agora é lida da URL mais recente.

## Capturas

As capturas estão em `docs/design/capturas/fase-3/`, todas no computador (1280 px) e no celular (Pixel 7):

| Tela                                     | Arquivos                   |
| ---------------------------------------- | -------------------------- |
| Página do tema Meio ambiente             | `tema-meio-ambiente-*.png` |
| Indicador com período de 2010 a 2025     | `indicador-periodo-*.png`  |
| Comparação, ficha e citação do indicador | `indicador-ficha-*.png`    |
| Comparar indicadores                     | `comparar-*.png`           |
| Busca global (Ctrl+K e menu do celular)  | `busca-global-*.png`       |

## Como testar

```powershell
npm test
```

```powershell
npm run build; npm run test:e2e
```

O novo `e2e/paginas.spec.ts` cobre:

- o redirecionamento do endereço antigo e o 404 de tema inexistente;
- o filtro de período, a ficha, a comparação e a citação do indicador;
- a escolha e a remoção na comparação, com JavaScript e sem;
- o atalho Ctrl+K.

O teste de acessibilidade (axe, WCAG 2.2 AA) passa a abrir as páginas de tema, a comparação e um indicador com período filtrado.

Para conferir à mão, com `npm run dev`:

1. Abra `/?eixo=educacao` e veja o endereço virar `/temas/educacao`.
2. Em `/indicadores/mapbiomas_vegetacao_nativa`, mude o período e copie o endereço numa aba nova.
3. Em `/comparar`, adicione dois indicadores do Censo 2022 e veja a tabela por área.
4. Em qualquer página interna, aperte Ctrl+K e busque "agua".

## O que falta

- **Revisão editorial** do mantenedor: os resumos dos nove temas (`RESUMOS_DOS_EIXOS`) e os indicadores principais de cada tema (`PRINCIPAIS_DOS_EIXOS`), em `src/lib/temas.ts`.
- **Comparação com Piauí, Brasil e municípios de referência**: exige carregar dados de outros territórios. A estrutura já aceita, porque as views têm uma linha por território. Isso pede um plano à parte: quais municípios de referência, de quais fontes, e o efeito no volume do banco.
- **Mapa sincronizado com os gráficos**, exportação em PNG e PDF e painel do IPS por dimensão: Fase 4.
