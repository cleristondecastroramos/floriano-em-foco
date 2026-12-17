# AGENTS.md — Floriano em Foco

Instruções para assistentes de código. Veja também `CLAUDE.md` (stack, comandos e regras).

## Relação com o Lovable

O projeto nasceu no Lovable, mas **o editor do Lovable não é mais usado**. O desenvolvimento
acontece neste repositório, com branches e PRs. O **Lovable Cloud** continua apenas como
backend (banco Postgres/Supabase), administrado pelo painel do Lovable (Cloud → Manage).

- A `main` é protegida: exige PR com o CI aprovado e não aceita force push. Nunca reescreva
  histórico já publicado.
- Não há chave de serviço nem conexão direta com o banco (os segredos do Lovable Cloud não
  podem ser lidos). Não tente obtê-las.
- Não use `LOVABLE_API_KEY`, o gateway de IA nem os conectores do Lovable.

## Banco de dados: fluxo de migrações

- **Fonte da verdade:** arquivos SQL em `supabase/migrations/AAAAMMDDHHMMSS_descricao.sql`,
  revisados no PR. Uma migração já aplicada nunca é editada: corrija com uma nova migração.
- **Aplicação:** depois do merge, o mantenedor cola cada migração pendente, em ordem, no
  editor SQL do Lovable Cloud (Cloud → Manage → SQL editor). Passo a passo em
  `docs/migracoes.md`.
- **Controle:** cada migração roda numa transação e registra o próprio nome em
  `interno.migracoes`; reaplicar uma migração falha sem alterar nada.
- **`drizzle/` está congelada:** é o histórico do Lovable. Não crie nem edite arquivos ali, e
  não reative o `drizzle-kit`.
- **Seeds** (`supabase/seed/`) contêm apenas dados de exemplo marcados como tal, nunca
  aplicados por migração.
- **Tipos do banco:** mantidos à mão em `src/types/banco.ts`, junto com cada migração (não há
  acesso para gerá-los pela CLI do Supabase).
- **Segurança:** toda tabela tem RLS. Leitura pública só nas tabelas e views de apresentação;
  `anon` e `authenticated` não têm permissão de escrita. Dados internos ficam no esquema
  `interno`, que não é exposto pela API.
- **Escrita da ingestão:** só pelas funções `public.ingestao_*`, que exigem um token cujo hash
  fica em `interno.tokens_ingestao`. O token em si só existe nos segredos do GitHub Actions.

## Arquitetura do front

- O painel público fica em `src/routes/index.tsx`; o eixo selecionado fica no search param
  da URL, para que links e recarregamentos mantenham a aba.
- Leituras de dados ficam em `src/lib/indicadores.functions.ts`, com cliente sem sessão e
  chave publishable: as políticas de SELECT controlam o acesso.
- Tipos, eixos e filtros de indicadores ficam em `src/lib/indicadores.ts`, contrato
  compartilhado entre a interface e os testes.
