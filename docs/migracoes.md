# Migrações do banco (Lovable Cloud)

O Lovable Cloud não oferece conexão direta com o Postgres nem a chave de serviço. As mudanças
de estrutura são feitas com arquivos SQL versionados em `supabase/migrations/`, aplicados à mão
no editor SQL do painel do Lovable.

## Regras

- Um arquivo por mudança: `AAAAMMDDHHMMSS_descricao.sql`, aplicado em ordem crescente.
- Cada arquivo roda entre `begin;` e `commit;` e, logo no início, registra o próprio nome em
  `interno.migracoes`. Se a migração já foi aplicada, o registro duplicado faz tudo ser
  desfeito, então reaplicar por engano não causa estrago.
- Uma migração aplicada nunca é editada. Para corrigir, crie outra.
- Toda migração precisa passar nos testes (`npm test` aplica todas num Postgres em memória,
  o PGlite) e ter os tipos correspondentes atualizados em `src/types/banco.ts`.
- A pasta `drizzle/` é o histórico do Lovable e fica congelada.

## Como aplicar

1. Revise e aprove o PR que traz a migração. O CI precisa estar verde.
2. No Lovable, abra o projeto, depois **Cloud → Manage → SQL editor**.
3. Descubra o que já foi aplicado:
   ```sql
   select nome, aplicada_em from interno.migracoes order by nome;
   ```
   Na primeira vez esse comando dá erro, porque o esquema `interno` ainda não existe. É o
   esperado.
4. Para cada arquivo pendente, em ordem: abra o arquivo no GitHub (botão "Raw"), copie
   **tudo**, cole no editor e execute. Confira se não houve erro antes de seguir para o próximo.
5. Faça o merge do PR logo em seguida. Entre o passo 4 e o fim do deploy no Vercel, o site
   pode mostrar o estado de erro, porque o código publicado ainda espera a estrutura antiga.
6. Rode o comando do passo 3 de novo e confira se o nome da migração aparece.

Se o editor recusar `begin;` ou `commit;`, não execute a migração sem essas linhas: avise no
PR, porque sem elas uma falha no meio deixaria o banco pela metade.

## Dados de exemplo (seed)

- `supabase/seed/exemplo.sql`: insere os 6 indicadores fictícios do protótipo, marcados com
  `exemplo = true`. O painel mostra um aviso enquanto eles existirem. Pode ser reaplicado.
- `supabase/seed/remover_exemplo.sql`: apaga todos os dados de exemplo. Isso é obrigatório
  antes de considerar o ambiente público pronto.

## Token de ingestão

O pipeline (Fase 3) escreve no banco pelas funções `public.ingestao_carregar` e
`public.ingestao_registrar_falha`, que exigem um token. O banco guarda só o hash SHA-256 do
token.

**Criar um token.** No seu computador:

```powershell
node -e "const c=require('crypto');const t=c.randomBytes(32).toString('base64url');console.log('TOKEN='+t);console.log('HASH='+c.createHash('sha256').update(t).digest('hex'))"
```

1. Guarde o `TOKEN` como segredo do repositório no GitHub, com o nome `INGESTAO_TOKEN`
   (Settings → Secrets and variables → Actions). Não salve o token em nenhum outro lugar.
2. No editor SQL, registre o `HASH`:
   ```sql
   insert into interno.tokens_ingestao (descricao, hash_sha256)
   values ('GitHub Actions', '<HASH>');
   ```

**Revogar um token** (por exemplo, se vazar). Primeiro veja os tokens e anote o `id` do que
vai sair; revogue só ele, para não derrubar os outros:

```sql
select id, descricao, criado_em, revogado_em from interno.tokens_ingestao order by id;
update interno.tokens_ingestao set revogado_em = now() where id = <id>;
```

Depois, crie um token novo e atualize o segredo no GitHub (ou rode de novo
`npm run ingestao:token-local`, se for o token local).

O token local (descrição "Execução local") é separado do token do GitHub e fica só no `.env`
do computador do mantenedor; ver "Execução local" em `docs/ingestao.md`.

## Conferências úteis

```sql
-- Últimas cargas por fonte
select * from public.v_status_fontes;
-- Erros das cargas que falharam (visível só no editor SQL, não pela API pública)
select id, fonte_codigo, inicio, erros from public.cargas where status = 'falha' order by id desc;
```
