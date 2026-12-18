# Guia de operação

Como manter o Floriano em Foco no ar e com os dados em dia. Escrito para quem assume a
manutenção sem ter acompanhado o desenvolvimento. Termos técnicos estão explicados na primeira
vez em que aparecem.

## Peças do sistema

| Peça                | Para que serve                                                                                                                                               | Onde fica                                           |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------- |
| Site                | páginas públicas                                                                                                                                             | Vercel (plano Hobby), `floriano-em-foco.vercel.app` |
| Banco de dados      | números, fontes e registro das cargas                                                                                                                        | Lovable Cloud (Postgres/Supabase)                   |
| Código              | site, ingestão, testes e documentação                                                                                                                        | GitHub, `cleristondecastroramos/floriano-em-foco`   |
| Ingestão automática | IBGE (população e economia), MDS, Tesouro (Siconfi), INPE (queimadas), Anatel (acessos), TSE (eleições) e FNDE (SIOPE), toda segunda-feira às 6h de Brasília | GitHub Actions, workflow "Ingestão de dados"        |
| Ingestão manual     | CNES (mensal) e INEP (anual)                                                                                                                                 | computador do mantenedor (`npm run ingestao:cnes`)  |
| Medição de acessos  | quantas vezes cada página foi vista, sem cookies                                                                                                             | GoatCounter, `cleriston.goatcounter.com`            |

"Carga" é uma execução da ingestão para uma fonte: baixa os números oficiais, confere e grava.
Cada carga fica registrada no banco, com data e resultado.

## Rotina

### Toda semana (5 minutos)

1. Abra a página pública **Situação dos dados** (`/situacao`). Todas as fontes devem estar
   "Em dia".
2. Se alguma aparecer como "Última tentativa falhou" ou "Atualização atrasada", siga
   [Quando uma carga falha](#quando-uma-carga-falha).

Conforme as configurações de notificação da conta, o GitHub também avisa por e-mail quando o
workflow agendado falha.

### Todo mês, nos primeiros dias (15 minutos)

1. No computador com o projeto e o `.env` (que tem o token local), rode:
   ```bash
   git pull
   npm ci
   npm run ingestao:cnes
   ```
   O resumo deve terminar com `carga N: ... alterado(s)`. O CNES é um retrato do cadastro no mês
   em que é coletado: **mês sem execução fica sem dado**, e não dá para recuperá-lo depois.
2. Confira a página do indicador "Estabelecimentos de saúde" e a `/situacao`.
3. Anote, para o relatório, os números do mês no painel do GoatCounter.

### Todo ano

- **INEP:** quando o INEP publicar a Sinopse Estatística da Educação Básica de um ano novo,
  copie o endereço do arquivo da página oficial para `ARQUIVOS`, no arquivo
  `pipeline/fontes/inep-sinopse.ts` (o nome do arquivo já mudou entre anos), confira com
  `INEP_ANOS=<ano> npm run ingestao -- --seco inep_sinopse_educacao_basica`, abra um PR e, depois
  do merge, rode `npm run ingestao:local` com `INEP_ANOS=<ano>`: assim só o ano novo é baixado
  (120 a 310 MB), em vez de todos (~1,2 GB). Antes, confira se a planilha manteve o mesmo formato
  (o teste e o modo seco acusam mudanças; ver "Custo do INEP" em `docs/ingestao.md`).
  Faça o mesmo com as **taxas de rendimento** (`pipeline/fontes/inep-rendimento.ts`, fonte
  `inep_taxas_rendimento`), que o INEP publica por volta do meio do ano.
- **Ideb (anos pares, quando sai a divulgação do ano ímpar anterior):** copie da página de
  resultados os três endereços novos (anos iniciais, anos finais e ensino médio, por município)
  para `ETAPAS` em `pipeline/fontes/inep-ideb.ts`, confira com
  `npm run ingestao -- --seco inep_ideb` e siga o mesmo caminho do PR.
- **Censo 2022:** confira na pasta do IBGE
  (`ftp.ibge.gov.br/Censos/Censo_Demografico_2022/Agregados_por_Setores_Censitarios/`) se algum
  dos arquivos por bairro usados foi revisado (a data está no nome). Se foi, siga o passo a passo
  de "Execução local" em `docs/ingestao.md` e, depois do merge, rode `npm run ingestao:censo`.
- **IPS Brasil (quando publicado):** a cada edição nova do IPS, siga "Edição nova" em
  `docs/ingestao.md` (inclui reler o farol na página do município) e, depois do merge, rode
  `npm run ingestao:ips`. Enquanto a licença dos dados não for confirmada, nada a fazer.
- **SINISA (em dezembro, quando o Ministério das Cidades divulga um ano novo):** na página de
  resultados do SINISA, veja se Floriano voltou às planilhas de água e esgoto e se saiu a de
  resíduos sólidos do ano seguinte. Troque os endereços e os nomes de arquivo em `ARQUIVOS`, no
  arquivo `pipeline/fontes/sinisa.ts`, confira com `npm run ingestao -- --seco sinisa`, abra um
  PR e, depois do merge, rode `npm run ingestao:sinisa` (baixa cerca de 50 MB).
- **Tokens:** troque os dois tokens de ingestão (ver [Tokens](#tokens-de-ingestao)).
- **Dependências:** rode `npm audit` e `npm outdated`; atualize em um PR, com o CI verde.

## Quando uma carga falha

1. **Veja o motivo.**
   - Ingestão automática: GitHub → _Actions_ → "Ingestão de dados" → execução com X vermelho.
     A linha `[fonte] FALHOU: ...` diz o motivo.
   - Ingestão manual: a mensagem aparece no terminal.
   - No editor SQL do Lovable Cloud:
     ```sql
     select fonte_codigo, inicio, erros from public.cargas
     where status = 'falha' order by inicio desc limit 10;
     ```
2. **Causas comuns.**

   | Mensagem                                       | O que fazer                                                                                 |
   | ---------------------------------------------- | ------------------------------------------------------------------------------------------- |
   | `falha ao buscar ... após 4 tentativas`        | servidor da fonte fora do ar ou lento; rode de novo mais tarde (no Actions: _Run workflow_) |
   | `token de ingestão inválido`                   | token revogado ou segredo errado; ver [Tokens](#tokens-de-ingestao)                         |
   | `lote inválido` ou erro de célula/campo        | a fonte mudou o formato; **não force a carga**: abra uma issue e ajuste o módulo da fonte   |
   | `UNABLE_TO_VERIFY_LEAF_SIGNATURE` (INEP no CI) | certificado intermediário vencido ou trocado; ver `pipeline/certificados/README.md`         |

3. Uma carga que falha **não apaga** os dados anteriores: o site continua mostrando o último
   valor válido, com a data de atualização antiga.
4. Rodar de novo é seguro: a ingestão é idempotente (o mesmo lote não duplica nada).

## Tokens de ingestão

Existem dois tokens, cada um com um registro em `interno.tokens_ingestao`:

| Token          | Onde fica                                        | Usado por                     |
| -------------- | ------------------------------------------------ | ----------------------------- |
| GitHub Actions | segredo `INGESTAO_TOKEN` do repositório          | ingestão automática           |
| Execução local | `.env` do computador do mantenedor (fora do git) | `npm run ingestao:cnes/local` |

- **Criar ou trocar o token local:** `npm run ingestao:token-local` e cole o `insert` mostrado
  no editor SQL. Depois revogue o anterior.
- **Criar ou trocar o token do GitHub:** ver `docs/migracoes.md`, seção "Token de ingestão".
- **Revogar:** sempre **um por vez**, pelo `id` (ver `docs/migracoes.md`). Revogar todos de uma
  vez derruba também o token novo.
- **Se vazar** (aparecer num print, chat, commit ou variável pública): revogue na hora e crie
  outro. Com o token, alguém poderia gravar números falsos no painel.
- Nunca guarde tokens em variáveis do GitHub (_Variables_): elas são públicas. Só em _Secrets_.

## Publicar mudanças no site

- Todo PR gera uma prévia no Vercel e roda o CI (lint, testes, build e testes de navegador).
- O merge na `main` publica em produção automaticamente, em 1 a 2 minutos.
- **Desfazer uma publicação com problema:** no painel do Vercel, em _Deployments_, escolha a
  publicação anterior e use _Promote to Production_ (instantâneo). Depois corrija o código com um
  PR que reverta a mudança (`git revert`), sem reescrever o histórico.
- Mudanças no banco: migração nova em `supabase/migrations/`, testada com `npm test` e aplicada à
  mão no editor SQL do Lovable Cloud **antes** do merge do código que depende dela
  (`docs/migracoes.md`).

## Cuidados com as contas

- **GitHub:** o agendamento é desligado pelo próprio GitHub depois de 60 dias sem atividade no
  repositório. Se a `/situacao` mostrar IBGE, MDS e Tesouro atrasados, reative o workflow na aba _Actions_.
- **Vercel (Hobby):** uso não comercial. Fique atento aos avisos de limite por e-mail.
- **Lovable Cloud:** acompanhe o uso no painel do projeto; o banco é pequeno (menos de mil valores
  por fonte), mas cada carga e cada visita usam recursos.
- **GoatCounter:** gratuito para uso público razoável, mantido por doações.
- **Troca de responsáveis:** transfira ou compartilhe as contas (GitHub, Vercel, Lovable Cloud e
  GoatCounter), gere tokens novos em nome do novo responsável e revogue os antigos.

## Onde encontrar o resto

| Assunto                                 | Documento                     |
| --------------------------------------- | ----------------------------- |
| Fontes, indicadores e limitações        | `docs/dicionario-de-dados.md` |
| Como a ingestão funciona e novas fontes | `docs/ingestao.md`            |
| Banco, migrações e tokens               | `docs/migracoes.md`           |
| Testes, Lighthouse, segurança e SEO     | `docs/qualidade.md`           |
| Modelo para o relatório de extensão     | `docs/relatorio-modelo.md`    |
