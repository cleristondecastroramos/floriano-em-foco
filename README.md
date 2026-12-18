# Floriano em Foco

Painéis abertos com dados públicos de **saúde**, **educação** e **assistência social** do
município de Floriano (PI).

Projeto de extensão da **Universidade Federal do Piauí (UFPI)**, Curso Superior de Tecnologia
em Gestão de Dados, Polo de Floriano, com devolutiva à comunidade. É feito para conselhos
municipais, gestores, escolas, associações e moradores, em linguagem simples.

> **Situação atual:** os indicadores exibidos ainda são **dados fictícios de exemplo**,
> marcados como tal na página. Eles serão substituídos por dados oficiais (fases 2 e 3) e
> removidos do ambiente público. Veja o [roteiro](roadmap.md).

## Princípios

- Todo número exibido tem **fonte, período de referência e data de atualização**.
- Somente dados **abertos e agregados**, sem informação pessoal.
- Valores suprimidos por sigilo aparecem como "suprimido", nunca como zero.
- Apenas ferramentas gratuitas e de código aberto.

## Tecnologias

- [TanStack Start](https://tanstack.com/start) (React 19, renderização no servidor) com Vite
- Tailwind CSS 4 e componentes [shadcn/ui](https://ui.shadcn.com)
- TanStack Query para cache de dados e zod para validação
- Banco de dados Postgres no **Lovable Cloud** (Supabase), usado apenas como backend
- Vitest e Testing Library; ESLint e Prettier
- Mapa com [Leaflet](https://leafletjs.com) e fundo do [OpenStreetMap](https://www.openstreetmap.org/copyright);
  limites do IBGE preparados com [mapshaper](https://github.com/mbloch/mapshaper)
- Hospedagem no **Vercel**

## Como rodar

Requisitos: Node.js 22 ou superior e **npm** (o gerenciador de pacotes oficial do projeto;
não use bun, yarn ou pnpm, para manter um só arquivo de lock, o `package-lock.json`).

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
| `npm run build`                           | build de produção (`.output/` localmente, `.vercel/output/` no Vercel)   |
| `npm run preview`                         | serve o build localmente                                                 |
| `npm run lint`                            | ESLint                                                                   |
| `npm run format` / `npm run format:check` | formata / confere a formatação (Prettier)                                |
| `npm run typecheck`                       | checagem de tipos (TypeScript)                                           |
| `npm test`                                | testes (Vitest)                                                          |
| `npm run test:e2e`                        | testes de navegador e acessibilidade (Playwright; ver docs/qualidade.md) |
| `npm run ingestao -- --seco`              | baixa e valida os dados das fontes, sem gravar (ver docs/ingestao.md)    |
| `npm run ingestao:local`                  | grava CNES e INEP a partir do computador do mantenedor                   |
| `npm run ingestao:cnes`                   | rotina mensal: grava só o CNES (ver docs/operacao.md)                    |
| `npm run ingestao:censo`                  | Censo 2022 por bairro e por área urbana/rural (sob demanda)              |
| `npm run ingestao:ips`                    | IPS Brasil, a cada edição nova (no computador)                           |
| `npm run ingestao:sinisa`                 | SINISA: água, esgoto e resíduos sólidos (uma vez por ano)                |

## Variáveis de ambiente

Copie `.env.example` para `.env`. **Nunca commite o `.env`.**

| Nome                       | Descrição                            |
| -------------------------- | ------------------------------------ |
| `SUPABASE_URL`             | URL do projeto no Lovable Cloud      |
| `SUPABASE_PUBLISHABLE_KEY` | chave **pública** (publishable/anon) |

As variáveis são validadas na inicialização (`src/lib/env.ts`). A aplicação recusa chaves
secretas: o site só lê dados públicos e não precisa de permissão de escrita.

> Nota: até a Fase 1 o `.env` era versionado no git. Ele continha apenas a URL e a chave
> pública, que já são públicas por natureza (vão para o navegador). O histórico não foi
> reescrito.

## Estrutura

```
src/
  routes/          páginas: início, indicador (série, tabela e CSV), mapa, glossário, "Sobre os
                   dados", "Situação dos dados", metodologia e privacidade; sitemap.xml
  features/        código específico de cada eixo (saude, educacao, assistencia) e do mapa
  components/      componentes compartilhados (estados, cartão, gráfico, tabela e CSV)
  components/ui/   componentes base do shadcn/ui
  lib/             dados, validação de ambiente e utilitários
  types/           tipos compartilhados (banco.ts: formato das views do banco)
  test/            testes
pipeline/          ingestão dos dados oficiais (ver docs/ingestao.md); geo/ gera a malha do mapa
public/geo/        camadas do mapa (bairros, área urbana/rural, setores), geradas por npm run geo:malha
supabase/migrations/  migrações SQL do banco (ver docs/migracoes.md)
supabase/seed/       dados fictícios de exemplo e script para removê-los
docs/              operação (comece por aqui), dicionário de dados, modelo de dados, ingestão,
                   migrações, qualidade e modelo de relatório de extensão
e2e/               testes de navegador (Playwright + axe-core)
drizzle/           histórico de migrações do Lovable (congelada)
.github/workflows/ CI em cada PR e ingestão semanal agendada
```

## Deploy (Vercel)

O site é publicado no Vercel, no **plano Hobby (gratuito)**. Premissa: o Floriano em Foco é
um projeto de extensão universitária **sem fins comerciais**, condição exigida pelo plano Hobby.
Se o projeto passar a ter uso comercial, o plano precisa ser revisto.

- O build detecta o Vercel automaticamente (preset `vercel` do Nitro); não há configuração extra.
- Configure `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` em _Project Settings → Environment
  Variables_ para os ambientes **Production** e **Preview**.
- Cada PR ganha uma URL de pré-visualização quando o repositório está conectado ao Vercel.

## Como contribuir

1. Crie uma branch a partir da `main` (ex.: `fase-2-modelo-de-dados`).
2. Faça mudanças pequenas, com commits em
   [Conventional Commits](https://www.conventionalcommits.org/pt-br/) em português
   (ex.: `feat: adiciona painel de educação`).
3. Antes de abrir o PR, rode `npm run lint`, `npm run typecheck` e `npm test`.
4. Abra um Pull Request com a descrição do que mudou e de como testar. O CI precisa passar.
5. Nunca inclua segredos, dados pessoais ou dados inventados.

Orientações para assistentes de código estão em [CLAUDE.md](CLAUDE.md) e [AGENTS.md](AGENTS.md).
