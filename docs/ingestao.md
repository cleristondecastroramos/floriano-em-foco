# Ingestão de dados

O pipeline fica em `pipeline/` e é escrito em TypeScript, executado diretamente pelo Node 24
(sem etapa de build). Cada fonte é um módulo em `pipeline/fontes/` com três partes:

| Parte           | O que faz                                                                 |
| --------------- | ------------------------------------------------------------------------- |
| `extrair()`     | baixa os dados da fonte oficial                                           |
| `transformar()` | função pura: converte a resposta em um lote validado (`pipeline/lote.ts`) |
| `CODIGO_FONTE`  | identifica a fonte no banco (`public.fontes.codigo`)                      |

O lote é enviado à função `public.ingestao_carregar`, que grava tudo numa única transação com
_upsert_. Reenviar o mesmo lote não altera nada, então a ingestão pode ser repetida a qualquer
momento. Se uma fonte falhar, a falha é registrada em `public.cargas` (status `falha`) e as
outras fontes continuam.

## Regras

- Só dados **abertos e agregados**, de fontes oficiais confirmadas na documentação de cada órgão.
- Valor suprimido por sigilo vira `situacao = 'suprimido'` com `valor` nulo, **nunca zero**.
  Valor ausente vira `indisponivel`. O símbolo original da fonte fica em `observacao`.
- Anos ou meses que a fonte não publica não são criados.
- Cada fonte tem teste com uma resposta real gravada em `pipeline/test/fixtures/` e um teste
  que envia o lote à função real de ingestão num Postgres em memória (PGlite).

## Como rodar

```bash
npm run ingestao -- --seco                         # todas as fontes, sem gravar no banco
npm run ingestao -- --seco ibge_estimativas_populacao
```

O modo seco não precisa de variáveis de ambiente: ele baixa, transforma, valida e mostra um
resumo. A gravação real de IBGE, MDS e Tesouro roda no GitHub Actions; CNES e INEP rodam no computador
do mantenedor (ver "Execução local").

## Execução local (CNES e INEP)

As APIs do CNES e o servidor de downloads do INEP não respondem de forma confiável aos
servidores do GitHub, que ficam fora do Brasil (timeout na conexão e no DNS), mas respondem
normalmente a partir do Brasil. Por isso essas duas fontes rodam no computador do mantenedor.

**Uma vez só, para criar o token local:**

```bash
npm run ingestao:token-local
```

O comando gera um token, grava em `.env` (ignorado pelo git) e mostra só o `insert` com o hash.
Cole esse `insert` no editor SQL do Lovable Cloud. O token local tem a descrição
"Execução local" e pode ser revogado sem afetar o do GitHub (ver `docs/migracoes.md`).

**Para carregar:**

```bash
npm run ingestao:local -- --seco   # confere sem gravar
npm run ingestao:local             # grava CNES e INEP
npm run ingestao:cnes              # rotina mensal: só o CNES (não baixa a Sinopse do INEP)
npm run ingestao:censo             # Censo 2022 por bairro e por área (só quando o IBGE revisar)
npm run ingestao:ips               # IPS Brasil (bloqueado até a licença; ver abaixo)
npm run ingestao:sinisa            # SINISA: água, esgoto e resíduos (uma vez por ano)
```

O **Censo 2022** (`ibge_censo_2022`) também roda só no computador, sob demanda: os arquivos
mudam raramente, e o agendamento semanal não precisa baixá-los. Ele baixa cerca de 17 MB de
arquivos nacionais do IBGE, guarda só as linhas de Floriano e consulta seis tabelas do SIDRA.
Quando o IBGE publicar um arquivo revisado (o nome traz a data, ex.: `..._BR_20261021.zip`),
troque o endereço em `ARQUIVOS` (`pipeline/fontes/ibge-censo-2022.ts`), confira com
`npm run ingestao -- --seco ibge_censo_2022`, atualize a fixture e a tabela de revisões do
dicionário de dados e abra um PR.

### IPS Brasil (bloqueado até a licença)

A fonte `ips_brasil` está implementada, testada e **bloqueada**: com `IPS_PUBLICADO = false`
(`src/lib/ips.ts`), `npm run ingestao:ips` termina com "bloqueada" sem baixar nem gravar nada,
e a ingestão sem nomes de fonte a deixa de fora. O modo seco funciona
(`npm run ingestao -- --seco ips_brasil`, baixa cerca de 8 MB, três CSVs nacionais). Detalhes em
`docs/dicionario-de-dados.md`.

**Publicar o IPS** (só com a licença dos dados confirmada por escrito):

1. Mantenedor: aplicar a migração `20261227120000_farol_de_desempenho.sql` no Lovable Cloud
   (`docs/migracoes.md`). Ela só acrescenta a coluna `farol`; o site atual continua funcionando.
2. Trocar `IPS_PUBLICADO` para `true`, registrar a licença confirmada em `FONTE.licenca`
   (`pipeline/fontes/ips-brasil.ts`) e abrir o PR. O teste "fica bloqueado" e o e2e
   "fica fora do ar" passam a ser os da página publicada: ajuste os testes que conferem a chave.
3. Depois do merge, rodar `npm run ingestao:ips` e conferir `/ips` no site.

**Edição nova** (uma vez por ano): pegar o `edition_id` no botão de download do portal e
acrescentá-lo em `ARQUIVOS`; acrescentar a edição em `EDICOES` (`ips-brasil-itens.ts`), com o
nome de cada coluna, e em `EDICOES_IPS` (`src/lib/ips.ts`), com o relatório metodológico;
conferir unidade e sentido de cada indicador no Anexo II do relatório novo; ler o farol na
página do município (`/explore/scorecard/2203909?year=AAAA`) e gravá-lo em
`pipeline/fontes/dados/ips-farol.json`, com a data da consulta e os 50 municípios do grupo;
atualizar a fixture e conferir com o modo seco.

Frequência: o CNES é um retrato do cadastro no mês da coleta, então rode **uma vez por mês**
(sem rodar, o mês fica sem dado). A Sinopse e as taxas de rendimento do INEP são anuais: rode quando
sair um ano novo e ele for acrescentado em `ARQUIVOS` de `pipeline/fontes/inep-sinopse.ts` ou de
`pipeline/fontes/inep-rendimento.ts`. O Ideb sai a cada dois anos, com a série inteira num
arquivo novo por etapa: troque os endereços em `ETAPAS` de `pipeline/fontes/inep-ideb.ts`.

**Custo do INEP.** Cada ano da Sinopse é um arquivo de 120 a 310 MB (2019 a 2025 somam cerca
de 1,2 GB); cada ano das taxas de rendimento, cerca de 30 MB (230 MB ao todo); o Ideb, cerca de
45 MB nos três arquivos.
Sem configuração, o INEP baixa **todos** os anos conferidos: isso é o que se quer na carga
inicial da série histórica, feita uma vez. Os números de anos passados não mudam, e a carga é
idempotente (rodar de novo não duplica nem apaga nada), então nos anos seguintes basta baixar só
o ano novo com a variável `INEP_ANOS` (lista separada por vírgulas; ano fora da lista conferida
faz a carga falhar). Ela vale para a Sinopse e para as taxas de rendimento; o Ideb sempre baixa
os três arquivos. Ela vale só para aquele comando; não a grave no `.env`.

```bash
INEP_ANOS=2026 npm run ingestao:local -- --seco   # bash
```

```powershell
$env:INEP_ANOS = "2026"; npm run ingestao:local; Remove-Item Env:INEP_ANOS   # PowerShell
```

Não foi feita a consulta ao banco para baixar só os anos que faltam: exigiria uma leitura
autenticada a mais no pipeline para economizar um download que acontece uma vez por ano.

## Agendamento (GitHub Actions)

O workflow `.github/workflows/ingestao.yml` roda toda segunda-feira às 9h UTC (6h em Brasília),
só com IBGE (população e economia), MDS, Tesouro (Siconfi), INPE (queimadas), Anatel (acessos), TSE (eleições) e FNDE (SIOPE), e pode ser disparado à mão em _Actions → Ingestão de dados → Run workflow_,
escolhendo fontes e o modo seco. Para ativá-lo:

1. Crie o token de ingestão e registre o hash no banco (ver `docs/migracoes.md`).
2. Em _Settings → Secrets and variables → Actions_, crie os **segredos** `SUPABASE_URL`,
   `SUPABASE_PUBLISHABLE_KEY` e `INGESTAO_TOKEN`.
3. Na aba _Variables_ da mesma página, crie a **variável** `INGESTAO_ATIVA` com o valor `true`.

Enquanto `INGESTAO_ATIVA` não existir, o workflow é ignorado. O GitHub desativa agendamentos de
repositórios sem atividade por 60 dias; se isso acontecer, reative o workflow na aba Actions.

Para acompanhar as cargas, consulte a view `public.v_status_fontes` ou a tabela `public.cargas`
no editor SQL.

## Adicionar uma fonte

1. Confirme na documentação oficial o endereço, o formato, os códigos e a licença. Anote as
   evidências no topo do módulo.
2. Grave uma resposta real reduzida em `pipeline/test/fixtures/`.
3. Crie `pipeline/fontes/<fonte>.ts` com `extrair`, `transformar`, `CODIGO_FONTE` e `FONTE`
   (dados da fonte, também enviados quando a carga falha), e registre o
   módulo na lista `fontes` de `pipeline/executar.ts`.
4. Escreva os testes (transformação, símbolos de sigilo, lote aceito pelo banco).
5. Documente os indicadores em `docs/dicionario-de-dados.md`.

## Situação das fontes

| Fonte                                              | Situação                                                                                 |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| IBGE — estimativas de população (6579)             | implementada                                                                             |
| CNES — estabelecimentos ativos                     | implementada; roda no computador do mantenedor, uma vez por mês (API bloqueia o GitHub)  |
| INEP — Sinopse do Censo Escolar                    | implementada para 2019 a 2025; roda no computador do mantenedor (120 a 310 MB por ano)   |
| CNES — leitos (`/assistencia-a-saude/cnes-leitos`) | descartada: a série para Floriano termina em 2014 e traz um único estabelecimento        |
| INEP — Ideb (rede pública, por etapa)              | implementada, 2005 a 2025; roda no computador do mantenedor (cerca de 45 MB)             |
| INEP — Taxas de rendimento (aprovação e abandono)  | implementada para 2019 a 2025; roda no computador do mantenedor (cerca de 30 MB por ano) |
| MDS — CadÚnico, Bolsa Família, CRAS e CREAS        | implementada pelo serviço MI Social, sem documentação oficial dos campos (uso aprovado)  |
