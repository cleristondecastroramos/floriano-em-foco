# CLAUDE.md â€” Floriano em Foco

PainÃ©is abertos com dados pÃºblicos de saÃºde, educaÃ§Ã£o e assistÃªncia social de Floriano (PI).
Projeto de extensÃ£o da UFPI (CST em GestÃ£o de Dados, Polo de Floriano). O pÃºblico inclui
conselhos municipais, gestores, escolas, associaÃ§Ãµes e moradores, muitos sem formaÃ§Ã£o tÃ©cnica.
**Toda a interface Ã© em portuguÃªs do Brasil.**

O desenvolvimento Ã© feito **somente no Claude Code**: o editor do Lovable nÃ£o Ã© mais usado.
O **Lovable Cloud** continua apenas como backend (banco Postgres/Supabase). Leia tambÃ©m
`AGENTS.md`.

## Stack

- **TanStack Start** (React 19 + SSR + server functions) sobre **Vite 8**, com `vite.config.ts`
  prÃ³prio (Tailwind, vite-tsconfig-paths, TanStack Start, Nitro e React). NÃ£o Ã© um SPA:
  as rotas sÃ£o arquivos em `src/routes/` (TanStack Router, file-based).
- **Nitro** gera o servidor e detecta o ambiente: preset `vercel` no Vercel (variÃ¡vel `VERCEL`),
  `node-server` localmente. Para forÃ§ar: `NITRO_PRESET=<preset>`.
- **Tailwind CSS 4** + **shadcn/ui** (sÃ³ `button` e `skeleton` instalados; adicione outros
  com `npx shadcn@latest add <componente>`) + `lucide-react`.
- **TanStack Query** (cache), **zod 4** (validaÃ§Ã£o), **Supabase JS** (leitura pÃºblica).
- **Testes:** Vitest 4 + Testing Library + jsdom. **Qualidade:** ESLint 9 + Prettier 3.
- **TypeScript estrito** (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`).
- Gerenciador de pacotes: **npm** (`package-lock.json`). NÃ£o usar bun, yarn ou pnpm.
- Deploy: **Vercel, plano Hobby** (projeto sem fins comerciais).

## Comandos

| AÃ§Ã£o                | Comando                                       |
| --------------------- | --------------------------------------------- |
| Instalar              | `npm install` (CI: `npm ci`)                  |
| Desenvolvimento       | `npm run dev` (porta 3000 ou a próxima livre) |
| Build                 | `npm run build`                               |
| PrÃ©-visualizar build | `npm run preview`                             |
| Lint                  | `npm run lint`                                |
| Formatar / conferir   | `npm run format` / `npm run format:check`     |
| Typecheck             | `npm run typecheck`                           |
| Testes                | `npm test` (ou `npm run test:watch`)          |

O CI (`.github/workflows/ci.yml`) roda lint, formataÃ§Ã£o, typecheck, testes e build em cada PR.

## Estrutura de pastas

```
src/
  routes/                 pÃ¡ginas (file-based). __root.tsx = shell, head, erro e 404
  routeTree.gen.ts        GERADO pelo TanStack Router â€” nÃ£o editar
  features/{saude,educacao,assistencia}/   cÃ³digo exclusivo de cada eixo
  components/             componentes compartilhados (estados.tsx: carregando/vazio/erro)
  components/ui/          componentes base do shadcn/ui
  lib/
    env.ts                    validaÃ§Ã£o das variÃ¡veis de ambiente (zod)
    indicadores.ts            tipos, eixos, filtro e queryOptions (contrato de dados)
    indicadores.functions.ts  server function de leitura pÃºblica (chave publishable, sem sessÃ£o)
    error-capture.ts, error-page.ts  captura de erros do SSR e pÃ¡gina de erro de Ãºltimo recurso
  types/                  tipos compartilhados
  integrations/supabase/types.ts   tipos do banco â€” GERADOS, nÃ£o editar Ã  mÃ£o
  test/                   setup e testes Vitest
  server.ts, start.ts, router.tsx   entrada do servidor, middlewares, criaÃ§Ã£o do router
drizzle/                  migraÃ§Ãµes aplicadas pelo Lovable (ver regra de banco abaixo)
supabase/config.toml      id do projeto Lovable Cloud
```

## VariÃ¡veis de ambiente (somente nomes)

| Nome                       | Onde     | ObservaÃ§Ã£o                                                |
| -------------------------- | -------- | ----------------------------------------------------------- |
| `SUPABASE_URL`             | servidor | URL do projeto                                              |
| `SUPABASE_PUBLISHABLE_KEY` | servidor | chave pÃºblica; chaves secretas sÃ£o recusadas por `env.ts` |

Valores nunca vÃ£o para o repositÃ³rio nem para respostas. `.env` Ã© ignorado pelo git;
use `.env.example`. VariÃ¡veis `VITE_*` sÃ£o expostas no navegador: nunca coloque segredos nelas.
O `.env` foi versionado atÃ© a Fase 1 (sÃ³ URL e chave pÃºblica); o histÃ³rico nÃ£o foi reescrito.

## ConvenÃ§Ãµes

- Commits em **Conventional Commits, em portuguÃªs** (`feat: adiciona painel de saÃºde`).
  MudanÃ§as pequenas. **Uma branch por fase** e PR com descriÃ§Ã£o. Nunca force push nem
  reescrita de histÃ³rico jÃ¡ publicado.
- TypeScript estrito, sem `any` desnecessÃ¡rio. Rodar lint, typecheck e testes antes de commitar.
- Imports com alias `@/` (ex.: `@/lib/indicadores`).
- Arquivos `*.server.ts` sÃ³ rodam no servidor; `*.functions.ts` e rotas vÃ£o para o bundle do
  cliente â€” nÃ£o importar cÃ³digo com segredos no topo desses arquivos.
- SeleÃ§Ã£o de eixo fica no search param da URL (`?eixo=`), para links e recarregamentos.
- Leituras pÃºblicas via server function com chave publishable e sem sessÃ£o: as polÃ­ticas
  RLS de SELECT controlam o acesso.
- Estados de carregamento, vazio e erro usam `src/components/estados.tsx`.
- Nomes de domÃ­nio em portuguÃªs (eixo, indicador, fonte, valor, carga).
- Arquivos com fim de linha LF (`.gitattributes`).

## Regras do projeto

1. **Segredos:** nunca mostrar nem commitar. Front sÃ³ usa a chave pÃºblica. Chave de serviÃ§o
   apenas em scripts locais ou segredos do CI.
2. **Dados:** nunca inventar. Todo nÃºmero exibido tem fonte, perÃ­odo de referÃªncia e data de
   atualizaÃ§Ã£o. Dados de exemplo sÃ£o marcados claramente e removidos do ambiente pÃºblico no fim.
3. Apenas dados **abertos e agregados**, sem informaÃ§Ã£o pessoal.
4. Valores suprimidos por sigilo sÃ£o marcados como **"suprimido"**, nunca como zero.
5. Antes de implementar uma fonte, **confirmar na documentaÃ§Ã£o oficial** endpoints, formatos e
   cÃ³digos. Sem confirmaÃ§Ã£o, perguntar â€” nÃ£o supor.
6. IngestÃ£o **idempotente e reexecutÃ¡vel** (upsert + registro de carga).
7. **Banco:** nÃ£o criar nem editar migraÃ§Ãµes em `drizzle/` enquanto o novo fluxo de migraÃ§Ãµes
   nÃ£o for aprovado (proposta pendente no PR da Fase 1).
8. NÃ£o editar arquivos com cabeÃ§alho "automatically generated" (`src/integrations/supabase/types.ts`,
   `src/routeTree.gen.ts`, `drizzle/schema.ts`); regenerÃ¡-los pela ferramenta.
9. Apenas ferramentas gratuitas e de cÃ³digo aberto.
10. Acessibilidade WCAG 2.1 AA, mobile-first, linguagem simples.
11. Trabalhar **uma fase por vez**; ao fim de cada fase, resumir o que mudou, como testar e o
    que falta, e pedir aprovaÃ§Ã£o. Perguntar sempre que houver impacto em custo, seguranÃ§a ou dados.
