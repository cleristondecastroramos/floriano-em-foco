# Floriano em Foco

PainÃ©is abertos com dados pÃºblicos de **saÃºde**, **educaÃ§Ã£o** e **assistÃªncia social** do
municÃ­pio de Floriano (PI).

Projeto de extensÃ£o da **Universidade Federal do PiauÃ­ (UFPI)**, Curso Superior de Tecnologia
em GestÃ£o de Dados, Polo de Floriano, com devolutiva Ã  comunidade. Ã‰ feito para conselhos
municipais, gestores, escolas, associaÃ§Ãµes e moradores, em linguagem simples.

> **SituaÃ§Ã£o atual:** os indicadores exibidos ainda sÃ£o **dados fictÃ­cios de exemplo**,
> marcados como tal na pÃ¡gina. Eles serÃ£o substituÃ­dos por dados oficiais (fases 2 e 3) e
> removidos do ambiente pÃºblico. Veja o [roteiro](roadmap.md).

## PrincÃ­pios

- Todo nÃºmero exibido tem **fonte, perÃ­odo de referÃªncia e data de atualizaÃ§Ã£o**.
- Somente dados **abertos e agregados**, sem informaÃ§Ã£o pessoal.
- Valores suprimidos por sigilo aparecem como "suprimido", nunca como zero.
- Apenas ferramentas gratuitas e de cÃ³digo aberto.

## Tecnologias

- [TanStack Start](https://tanstack.com/start) (React 19, renderizaÃ§Ã£o no servidor) com Vite
- Tailwind CSS 4 e componentes [shadcn/ui](https://ui.shadcn.com)
- TanStack Query para cache de dados e zod para validaÃ§Ã£o
- Banco de dados Postgres no **Lovable Cloud** (Supabase), usado apenas como backend
- Vitest e Testing Library; ESLint e Prettier
- Hospedagem no **Vercel**

## Como rodar

Requisitos: Node.js 22 ou superior e **npm** (o gerenciador de pacotes oficial do projeto;
nÃ£o use bun, yarn ou pnpm, para manter um sÃ³ arquivo de lock, o `package-lock.json`).

```sh
git clone https://github.com/cleristondecastroramos/floriano-em-foco.git
cd floriano-em-foco
npm install
cp .env.example .env   # preencha os valores (veja abaixo)
npm run dev            # http://localhost:3000 (ou a próxima porta livre)
```

| Comando                                   | O que faz                                                                |
| ----------------------------------------- | ------------------------------------------------------------------------ |
| `npm run dev`                             | servidor de desenvolvimento                                              |
| `npm run build`                           | build de produÃ§Ã£o (`.output/` localmente, `.vercel/output/` no Vercel) |
| `npm run preview`                         | serve o build localmente                                                 |
| `npm run lint`                            | ESLint                                                                   |
| `npm run format` / `npm run format:check` | formata / confere a formataÃ§Ã£o (Prettier)                              |
| `npm run typecheck`                       | checagem de tipos (TypeScript)                                           |
| `npm test`                                | testes (Vitest)                                                          |

## VariÃ¡veis de ambiente

Copie `.env.example` para `.env`. **Nunca commite o `.env`.**

| Nome                       | DescriÃ§Ã£o                           |
| -------------------------- | ------------------------------------- |
| `SUPABASE_URL`             | URL do projeto no Lovable Cloud       |
| `SUPABASE_PUBLISHABLE_KEY` | chave **pÃºblica** (publishable/anon) |

As variÃ¡veis sÃ£o validadas na inicializaÃ§Ã£o (`src/lib/env.ts`). A aplicaÃ§Ã£o recusa chaves
secretas: o site sÃ³ lÃª dados pÃºblicos e nÃ£o precisa de permissÃ£o de escrita.

> Nota: atÃ© a Fase 1 o `.env` era versionado no git. Ele continha apenas a URL e a chave
> pÃºblica, que jÃ¡ sÃ£o pÃºblicas por natureza (vÃ£o para o navegador). O histÃ³rico nÃ£o foi
> reescrito.

## Estrutura

```
src/
  routes/          pÃ¡ginas (cada arquivo Ã© uma rota); __root.tsx Ã© o layout geral
  features/        cÃ³digo especÃ­fico de cada eixo: saude, educacao, assistencia
  components/      componentes compartilhados (estados de carregamento, vazio e erro)
  components/ui/   componentes base do shadcn/ui
  lib/             dados, validaÃ§Ã£o de ambiente e utilitÃ¡rios
  types/           tipos compartilhados
  integrations/supabase/types.ts   tipos do banco (gerados, nÃ£o editar)
  test/            testes
drizzle/           migraÃ§Ãµes do banco criadas pelo Lovable (nÃ£o editar Ã  mÃ£o)
.github/workflows/ CI: lint, formataÃ§Ã£o, typecheck, testes e build em cada PR
```

## Deploy (Vercel)

O site Ã© publicado no Vercel, no **plano Hobby (gratuito)**. Premissa: o Floriano em Foco Ã©
um projeto de extensÃ£o universitÃ¡ria **sem fins comerciais**, condiÃ§Ã£o exigida pelo plano Hobby.
Se o projeto passar a ter uso comercial, o plano precisa ser revisto.

- O build detecta o Vercel automaticamente (preset `vercel` do Nitro); nÃ£o hÃ¡ configuraÃ§Ã£o extra.
- Configure `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` em _Project Settings â†’ Environment
  Variables_ para os ambientes **Production** e **Preview**.
- Cada PR ganha uma URL de prÃ©-visualizaÃ§Ã£o quando o repositÃ³rio estÃ¡ conectado ao Vercel.

## Como contribuir

1. Crie uma branch a partir da `main` (ex.: `fase-2-modelo-de-dados`).
2. FaÃ§a mudanÃ§as pequenas, com commits em
   [Conventional Commits](https://www.conventionalcommits.org/pt-br/) em portuguÃªs
   (ex.: `feat: adiciona painel de educaÃ§Ã£o`).
3. Antes de abrir o PR, rode `npm run lint`, `npm run typecheck` e `npm test`.
4. Abra um Pull Request com a descriÃ§Ã£o do que mudou e de como testar. O CI precisa passar.
5. Nunca inclua segredos, dados pessoais ou dados inventados.

OrientaÃ§Ãµes para assistentes de cÃ³digo estÃ£o em [CLAUDE.md](CLAUDE.md) e [AGENTS.md](AGENTS.md).
