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
resumo. A gravação real roda no GitHub Actions; para rodar localmente, defina
`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` e `INGESTAO_TOKEN` só na sessão do terminal.

## Agendamento (GitHub Actions)

O workflow `.github/workflows/ingestao.yml` roda toda segunda-feira às 9h UTC (6h em Brasília)
e pode ser disparado à mão em _Actions → Ingestão de dados → Run workflow_, escolhendo fontes e
o modo seco. Para ativá-lo:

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
3. Crie `pipeline/fontes/<fonte>.ts` com `extrair`, `transformar` e `CODIGO_FONTE`, e registre o
   módulo na lista `fontes` de `pipeline/executar.ts`.
4. Escreva os testes (transformação, símbolos de sigilo, lote aceito pelo banco).
5. Documente os indicadores em `docs/dicionario-de-dados.md`.

## Situação das fontes

| Fonte                                              | Situação                                                                                                 |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| IBGE — estimativas de população (6579)             | implementada                                                                                             |
| CNES — estabelecimentos ativos                     | implementada (API do Ministério da Saúde; instável, por isso as buscas têm novas tentativas)             |
| INEP — Sinopse do Censo Escolar                    | implementada para 2025; baixa ~232 MB a cada execução                                                    |
| CNES — leitos (`/assistencia-a-saude/cnes-leitos`) | descartada: a série para Floriano termina em 2014 e traz um único estabelecimento                        |
| INEP — Ideb e taxas de rendimento                  | arquivos não localizados nas páginas oficiais                                                            |
| MDS — CadÚnico, Bolsa Família, CadSUAS             | serviço `aplicacoes.mds.gov.br/sagi/servicos/misocial` responde, mas sem documentação oficial dos campos |
