# CLAUDE.md — Floriano em Foco

Painéis abertos com dados públicos de saúde, educação e assistência social de Floriano (PI).
Projeto de extensão da UFPI (CST em Gestão de Dados, Polo de Floriano). O público inclui
conselhos municipais, gestores, escolas, associações e moradores, muitos sem formação técnica.
**Toda a interface é em português do Brasil.**

O desenvolvimento é feito **somente no Claude Code**: o editor do Lovable não é mais usado.
O **Lovable Cloud** continua apenas como backend (banco Postgres/Supabase). Leia também
`AGENTS.md`.

## Stack

- **TanStack Start** (React 19 + SSR + server functions) sobre **Vite 8**, com `vite.config.ts`
  próprio (Tailwind, vite-tsconfig-paths, TanStack Start, Nitro e React). Não é um SPA:
  as rotas são arquivos em `src/routes/` (TanStack Router, file-based).
- **Nitro** gera o servidor e detecta o ambiente: preset `vercel` no Vercel (variável `VERCEL`),
  `node-server` localmente. Para forçar: `NITRO_PRESET=<preset>`.
- **Tailwind CSS 4** + **shadcn/ui** (só `button` e `skeleton` instalados; adicione outros
  com `npx shadcn@latest add <componente>`) + `lucide-react`. Fontes Source Serif 4 e Public Sans
  pelo `@fontsource-variable` (OFL-1.1), servidas do próprio domínio.
- **TanStack Query** (cache), **zod 4** (validação), **Supabase JS** (leitura pública via PostgREST).
- **Testes:** Vitest 4 + Testing Library + jsdom; migrações testadas em Postgres em memória (PGlite);
  Playwright + axe-core no navegador (`e2e/`). **Qualidade:** ESLint 9 + Prettier 3.
- **TypeScript estrito** (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`).
- Gerenciador de pacotes: **npm** (`package-lock.json`). Não usar bun, yarn ou pnpm.
- Deploy: **Vercel, plano Hobby** (projeto sem fins comerciais).

## Comandos

| Ação                  | Comando                                       |
| --------------------- | --------------------------------------------- |
| Instalar              | `npm install` (CI: `npm ci`)                  |
| Desenvolvimento       | `npm run dev` (porta 3000 ou a próxima livre) |
| Build                 | `npm run build`                               |
| Pré-visualizar build  | `npm run preview`                             |
| Lint                  | `npm run lint`                                |
| Formatar / conferir   | `npm run format` / `npm run format:check`     |
| Typecheck             | `npm run typecheck`                           |
| Testes                | `npm test` (ou `npm run test:watch`)          |
| Testes de navegador   | `npm run test:e2e` (Playwright + axe)         |
| Ingestão (sem gravar) | `npm run ingestao -- --seco`                  |
| Ingestão CNES e INEP  | `npm run ingestao:local` (no computador)      |
| Rotina mensal do CNES | `npm run ingestao:cnes` (no computador)       |
| Censo 2022 (bairros)  | `npm run ingestao:censo` (no computador)      |
| SINISA (saneamento)   | `npm run ingestao:sinisa` (no computador)     |
| MapBiomas (coleção)   | `npm run ingestao:mapbiomas` (no computador)  |
| IPS Brasil (edições)  | `npm run ingestao:ips` (no computador)        |
| Malha do mapa (IBGE)  | `npm run geo:malha` (grava em `public/geo/`)  |

O CI (`.github/workflows/ci.yml`) roda lint, formatação, typecheck, testes e build em cada PR,
e os testes de navegador (Playwright, desktop e celular, com axe-core) contra o build de produção.
Ver `docs/qualidade.md` (Lighthouse, cabeçalhos de segurança, SEO).

## Estrutura de pastas

```
src/
  routes/                 páginas (file-based). __root.tsx = shell, cabeçalho, rodapé, erro e 404
                          index (início: busca, destaques, temas, perguntas; ?eixo= redireciona), temas.$tema (resumo e principais),
                          indicadores.$codigo (série com período na URL, ficha, tabela, CSV, citação), comparar,
                          mapa (Leaflet + tabela), glossario, fontes ("Sobre os dados"),
                          situacao (status das fontes), metodologia, privacidade,
                          sitemap[.]xml (rota de servidor), design (guia visual interno, noindex)
  design/tokens.css       ÚNICO arquivo com valores de cor, fonte, tamanho, espaço e movimento
  routeTree.gen.ts        GERADO pelo TanStack Router — não editar
  features/{saude,educacao,assistencia}/   código exclusivo de cada eixo
  features/mapa/          mapa (Leaflet só aqui, por import dinâmico), camadas e cores
  components/             componentes compartilhados: cabeçalho, rodapé, marca, selos, dica,
                          selo de tema, estados, cartão, gráfico SVG, tabela, CSV
  components/ui/          componentes base do shadcn/ui
  lib/
    env.ts                    validação das variáveis de ambiente (zod)
    indicadores.ts            tipos, eixos, filtro e queryOptions (contrato de dados)
    indicadores.functions.ts  server function de leitura pública (chave publishable, sem sessão)
    territorios.ts            código IBGE de Floriano
    serie.ts, csv.ts          funções puras de série histórica (gráfico) e geração do CSV
    glossario.ts              termos do glossário, em ordem alfabética
    mapa.ts                   mapa de fundo (blocos, atribuição, origem do CSP), divisões, tabela
    situacao.ts               rotina de atualização e prazo de cada fonte (página /situacao)
    mapbiomas.ts              citação, avisos e selos do MapBiomas (compartilhado com o pipeline)
    site.ts, seguranca.ts, acessos.ts  metadados, cabeçalhos de segurança, GoatCounter
    error-capture.ts, error-page.ts  captura de erros do SSR e página de erro de último recurso
  types/banco.ts          tipos e esquemas zod das views do banco (mantidos à mão)
  test/                   setup e testes Vitest
  server.ts, start.ts, router.tsx   entrada do servidor, middlewares, criação do router
pipeline/                 ingestão: lote.ts, cliente.ts, executar.ts, fontes/ (ver docs/ingestao.md)
pipeline/geo/             gerar-malha.ts (npm run geo:malha) e validar.ts (integridade da malha)
public/geo/               camadas do mapa em GeoJSON, versionadas no Git
supabase/migrations/      migrações SQL (fonte da verdade do banco)
supabase/seed/            dados de exemplo (fictícios) e script para removê-los
docs/                     operação, dicionário e modelo de dados, migrações, ingestão, qualidade
                          e modelo de relatório de extensão
drizzle/                  histórico do Lovable — congelada
supabase/config.toml      id do projeto Lovable Cloud
```

## Variáveis de ambiente (somente nomes)

| Nome                       | Onde     | Observação                                                |
| -------------------------- | -------- | --------------------------------------------------------- |
| `SUPABASE_URL`             | servidor | URL do projeto                                            |
| `SUPABASE_PUBLISHABLE_KEY` | servidor | chave pública; chaves secretas são recusadas por `env.ts` |
| `INGESTAO_TOKEN`           | CI/local | segredo do GitHub Actions; token local só no `.env`       |
| `INEP_ANOS`                | local    | opcional; anos da Sinopse e do rendimento (ex.: `2026`)   |

Valores nunca vão para o repositório nem para respostas. `.env` é ignorado pelo git;
use `.env.example`. Variáveis `VITE_*` são expostas no navegador: nunca coloque segredos nelas.
O `.env` foi versionado até a Fase 1 (só URL e chave pública); o histórico não foi reescrito.

## Convenções

- Commits em **Conventional Commits, em português** (`feat: adiciona painel de saúde`).
  Mudanças pequenas. **Uma branch por fase** e PR com descrição. Nunca force push nem
  reescrita de histórico já publicado.
- TypeScript estrito, sem `any` desnecessário. Rodar lint, typecheck e testes antes de commitar.
- Imports com alias `@/` (ex.: `@/lib/indicadores`).
- Arquivos `*.server.ts` só rodam no servidor; `*.functions.ts` e rotas vão para o bundle do
  cliente — não importar código com segredos no topo desses arquivos.
- O tema fica no endereço (`/temas/<tema>`; o antigo `?eixo=` redireciona), para links e recarregamentos. Destaques
  e perguntas da página inicial ficam em `src/lib/inicio.ts` (um destaque por tema, variação
  calculada por `regraVariacao`); páginas internas usam a trilha (`src/components/trilha.tsx`).
  Cada tema tem página em `/temas/<tema>` (hífen no lugar de `_`, `slugDoEixo`); resumos e
  indicadores principais dos temas ficam em `src/lib/temas.ts` (texto editorial, revisado pelo
  mantenedor). Filtros ficam na URL: período do indicador (`?de=&ate=`) e comparação
  (`/comparar?indicadores=a,b`, até quatro, cada um com o próprio gráfico). Busca global no
  cabeçalho com Ctrl+K.
- Eixos (tipo `public.eixo`): `saude`, `educacao`, `assistencia_social`, `economia`, `saneamento`, `meio_ambiente`,
  `conectividade`, `participacao` e `contexto`.
  Eixo novo exige migração (`alter type ... add value`), `pipeline/lote.ts`, `src/types/banco.ts`
  e `src/lib/indicadores.ts` (nome e ordem da aba) e o ícone em `src/lib/temas.ts`
  e a cor `--eixo-<id>` em `src/design/tokens.css` (contraste conferido por `tokens.test.ts`).
- Leituras públicas via server function com chave publishable e sem sessão: as políticas
  RLS de SELECT controlam o acesso.
- Estados de carregamento, vazio e erro usam `src/components/estados.tsx`.
- Gráficos em SVG próprio (`grafico-serie.tsx`), sem biblioteca: eixo a partir de zero, linha
  interrompida onde não há dado, rótulo direto no último ponto, descrição em texto e tabela com
  todos os valores. O título visível vem de `tituloCalculado()` (`src/lib/titulos.ts`): cada regra
  de texto tem teste e devolve `null` quando os dados não sustentam a frase; texto de destaque
  novo vira regra testada ou é revisado pelo mantenedor.
- **Estilo:** valores só em `src/design/tokens.css`; `styles.css` e componentes usam `var(--…)`
  (o teste `tokens.test.ts` recusa cor literal em outros arquivos e confere os contrastes).
  Mobile-first (regras base para o celular, `min-width` para telas maiores), foco de 3 px,
  alvos de 44 px e nada animado com `prefers-reduced-motion`. Componentes novos entram também
  no guia `/design`.
- Metadados de página só com `metaDaPagina()` (`src/lib/site.ts`). Cabeçalhos de segurança em
  `src/lib/seguranca.ts` (não no `vercel.json`, que o Nitro não usa).
- Código que vai para o navegador não importa `zod` (pesa no pacote); validação com zod fica no
  servidor.
- Toda página tem `<main id="conteudo" tabIndex={-1}>` (alvo do "pular para o conteúdo" e do
  foco ao trocar de página).
- Nomes de domínio em português (eixo, indicador, fonte, valor, carga).
- **Mapas: arquivos estáticos, sem PostGIS** (decisão da Fase B). Os limites ficam em
  `public/geo/` (GeoJSON simplificado, versionado no Git), gerados por `npm run geo:malha` a
  partir da malha de setores do IBGE e conferidos por `pipeline/test/geo-malha.test.ts`
  (geometria válida, tudo dentro do município). O banco guarda só códigos (`territorios`,
  com `pai_codigo`). Bairros: só a divisão do IBGE (Censo 2022). Setores: só desenho, sem
  números. Valores por bairro e por área urbana/rural ficam nas mesmas views, com
  `territorio_codigo` do bairro (`2203909001`…) ou da área (`2203909_urbana`/`_rural`); o mapa e
  a página do indicador os leem com `listarValoresNoMunicipio`. Números por área urbana/rural
  vêm sempre das tabelas do SIDRA, nunca de soma de setores. Leaflet só na página do mapa; o provedor do mapa de fundo fica em
  `src/lib/mapa.ts` (trocar ali troca também o CSP).
- **IPS Brasil: publicado com autorização**, sob a condição de citar a fonte e a edição e trazer
  link para o IPS Brasil em toda tela com valores do IPS (`CitacaoIps`). A chave `IPS_PUBLICADO`
  (`src/lib/ips.ts`) desliga carga e páginas de uma vez. Valores do CSV (nunca do XLSX,
  corrompido), farol lido na página do município (`pipeline/fontes/dados/ips-farol.json`),
  tabela por edição sem gráfico de linha, e
  sempre o aviso de comparabilidade e a explicação do grupo de 50 municípios. O IPS não entra
  nos cartões da home (`listarIndicadores` exclui a fonte). A coluna `valores.farol` só existe
  depois da migração `20261227120000_farol_de_desempenho`: só `obterIps` a lê.
- **MapBiomas (CC BY 4.0):** uma coleção por vez, registrada na `observacao` de cada valor com a
  data de acesso; a citação exigida aparece na página do indicador e na coluna `citacao` do CSV.
  Nomes de classe da legenda oficial; avisos de último ano só com o que a nota metodológica afirma.
- Consultas de cartões e séries **sempre filtram pelo território** (`CODIGO_IBGE_FLORIANO`):
  as views têm uma linha por território, inclusive bairros e área urbana/rural.
- Arquivos com fim de linha LF (`.gitattributes`).

## Critérios de design e de painel (redesenho, Fases 0 a 3)

**Direção escolhida: proposta A, "Caderno de dados"** (`docs/design/direcao-visual.md`).

- Nome público "Dados Públicos Floriano/PI", com "Dados" de maior peso. "Floriano em Foco" só aparece na nota histórica da página Sobre.
- Paleta papel, azul-petróleo e terracota.
- Fontes Source Serif 4 e Public Sans, auto-hospedadas.
- As nove cores de tema validadas, sempre com nome e ícone.
- Navegação por eixo no cabeçalho (menu recolhível no celular), temas em lista, sem menu lateral.
- Contato: `[PREENCHER]` até decisão do mantenedor.
- Título de gráfico só afirma o que os dados sustentam, com teste para cada regra de texto.

Fontes e detalhes em `docs/design/pesquisa.md`; direção visual em `docs/design/direcao-visual.md`.

- **Painel (regulador britânico, OSR):**
  - link visível para a fonte e o produtor de cada número;
  - data da última atualização e calendário de atualização;
  - limitações claras e em destaque, sem avisos vagos como "use com cautela";
  - revisões e correções informadas;
  - dados para download;
  - contato da equipe;
  - declaração de acessibilidade.
- **WCAG 2.2 AA**, além das regras da 2.1:
  - foco nunca encoberto, nem por cabeçalho fixo;
  - alvos de toque de pelo menos 24 × 24 px (o projeto usa 44 px);
  - alternativa de um clique para toda ação de arrastar, como no mapa;
  - ajuda e contato na mesma posição em todas as páginas;
  - contraste de 4,5:1 para texto e 3:1 para elementos gráficos;
  - nada só por cor.
- **Gráficos (guias de governo):**
  - título que enuncia a conclusão, só quando calculado a partir dos dados ou revisado pelo mantenedor;
  - subtítulo com medida, geografia e período;
  - rótulos diretos em vez de legenda e no máximo quatro séries;
  - anotação curta (cerca de 50 caracteres) perto do ponto;
  - linhas de grade claras;
  - texto alternativo e tabela logo abaixo;
  - fonte com link para o conjunto de dados.
- **Tabelas:**
  - em HTML, sem células mescladas;
  - números alinhados à direita;
  - destaque nunca só por cor;
  - "suprimido" e "sem dado" escritos por extenso.

## Regras do projeto

1. **Segredos:** nunca mostrar nem commitar. Front só usa a chave pública. Chave de serviço
   apenas em scripts locais ou segredos do CI.
2. **Dados:** nunca inventar. Todo número exibido tem fonte, período de referência e data de
   atualização. Dados de exemplo são marcados claramente e removidos do ambiente público no fim.
3. Apenas dados **abertos e agregados**, sem informação pessoal.
4. Valores suprimidos por sigilo são marcados como **"suprimido"**, nunca como zero.
5. Antes de implementar uma fonte, **confirmar na documentação oficial** endpoints, formatos e
   códigos. Sem confirmação, perguntar — não supor.
6. Ingestão **idempotente e reexecutável** (upsert + registro de carga). Cada fonte em
   `pipeline/fontes/`, com fixture real e teste contra a função de ingestão (`docs/ingestao.md`).
7. **Banco:** migrações só em `supabase/migrations/` (SQL, uma por mudança, nunca editadas depois
   de aplicadas), testadas com `npm test` e aplicadas pelo mantenedor no editor SQL do Lovable
   Cloud (`docs/migracoes.md`). `drizzle/` está congelada. Tipos das views ficam em
   `src/types/banco.ts`, mantidos à mão e validados com zod.
8. Não editar arquivos gerados (`src/routeTree.gen.ts`, `drizzle/`); regenerá-los pela ferramenta.
9. Apenas ferramentas gratuitas e de código aberto.
10. Acessibilidade WCAG 2.1 AA, mobile-first, linguagem simples.
11. Trabalhar **uma fase por vez**; ao fim de cada fase, resumir o que mudou, como testar e o
    que falta, e pedir aprovação. Perguntar sempre que houver impacto em custo, segurança ou dados.
