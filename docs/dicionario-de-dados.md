# Dicionário de dados

Lista das fontes e dos indicadores publicados pelo painel. Cada indicador é gravado em
`public.indicadores` e seus valores em `public.valores` (ver `docs/modelo-de-dados.md`).
Os textos de "como ler" e "limitações" ficam no banco para serem exibidos no site.

Situação de um valor (`situacao`):

| Situação       | Significado                                                           |
| -------------- | --------------------------------------------------------------------- |
| `ok`           | valor publicado pela fonte                                            |
| `suprimido`    | a fonte omitiu o valor por sigilo; **não é zero**                     |
| `indisponivel` | a fonte não publicou o valor; o símbolo original fica em `observacao` |

Períodos são gravados como o primeiro dia do período: `2025-01-01` para o ano de 2025 e
`2025-03-01` para março de 2025.

## IBGE — Estimativas da população residente

| Campo         | Valor                                                        |
| ------------- | ------------------------------------------------------------ |
| Código        | `ibge_estimativas_populacao`                                 |
| Órgão         | IBGE                                                         |
| Endereço      | https://sidra.ibge.gov.br/tabela/6579                        |
| Acesso        | API de agregados v3, tabela 6579, variável 9324              |
| Periodicidade | anual                                                        |
| Territórios   | Floriano (2203909), Piauí (22) e Brasil (1)                  |
| Licença       | dado público do IBGE; a tabela não indica licença específica |

### `populacao_estimada` — População estimada

| Campo      | Valor                                                                   |
| ---------- | ----------------------------------------------------------------------- |
| Eixo       | contexto                                                                |
| Unidade    | pessoas (0 casas decimais)                                              |
| Fórmula    | valor publicado pelo IBGE, sem transformação                            |
| Períodos   | 2001 a 2026, exceto 2007, 2010, 2022 e 2023 (anos de censo ou contagem) |
| Como ler   | ajuda a dar escala aos outros números                                   |
| Limitações | é uma estimativa, não uma contagem                                      |
| Símbolos   | `X` → suprimido; outros símbolos não numéricos → indisponível           |

## Ministério da Saúde — CNES (estabelecimentos de saúde)

| Campo         | Valor                                                                             |
| ------------- | --------------------------------------------------------------------------------- |
| Código        | `ms_cnes_estabelecimentos`                                                        |
| Órgão         | Ministério da Saúde                                                               |
| Endereço      | https://apidadosabertos.saude.gov.br/v1/                                          |
| Acesso        | `GET /cnes/estabelecimentos?codigo_municipio=220390&status=1` (20 por página)     |
| Periodicidade | mensal: situação do cadastro no mês da coleta (a API não guarda histórico)        |
| Territórios   | Floriano (2203909)                                                                |
| Licença       | dado aberto do Ministério da Saúde; a API não indica licença específica dos dados |

Os indicadores contam estabelecimentos **ativos** (`status=1`), públicos e privados, usando os
códigos da tabela oficial `GET /cnes/tipounidades`. A API também traz nome, endereço e contato
de cada estabelecimento; nada disso é gravado.

| Código                                   | Nome                                                   | Regra                                                    |
| ---------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------- |
| `cnes_estabelecimentos_ativos`           | Estabelecimentos de saúde                              | todos os ativos                                          |
| `cnes_estabelecimentos_sus_ambulatorial` | Estabelecimentos com atendimento ambulatorial pelo SUS | `estabelecimento_faz_atendimento_ambulatorial_sus = SIM` |
| `cnes_unidades_basicas`                  | Unidades básicas de saúde                              | tipos 1 (posto de saúde) e 2 (centro de saúde/UBS)       |
| `cnes_hospitais`                         | Hospitais                                              | tipos 5 (hospital geral) e 7 (hospital especializado)    |
| `cnes_caps`                              | Centros de Atenção Psicossocial (CAPS)                 | tipo 70                                                  |

Limitações: mostra o cadastro no mês da coleta, mantido pelos próprios gestores; o histórico
se forma a cada coleta. Unidades mistas e hospitais-dia não entram em "Hospitais".

## INEP — Sinopse Estatística da Educação Básica

| Campo         | Valor                                                                                                 |
| ------------- | ----------------------------------------------------------------------------------------------------- |
| Código        | `inep_sinopse_educacao_basica`                                                                        |
| Órgão         | INEP                                                                                                  |
| Endereço      | https://www.gov.br/inep/pt-br/acesso-a-informacao/dados-abertos/sinopses-estatisticas/educacao-basica |
| Acesso        | um `.zip` por ano (120 a 310 MB; o nome muda entre anos), planilhas 1.1 e 3.1                         |
| Periodicidade | anual; data de referência: última quarta-feira de maio                                                |
| Anos          | 2019 a 2025 (cada ano novo só entra depois de conferido o leiaute)                                    |
| Licença       | portal do INEP sob CC BY-ND 3.0; números reproduzidos sem alteração, com citação                      |

Todas as redes (federal, estadual, municipal e privada).

| Código                               | Nome                             | Planilha e coluna |
| ------------------------------------ | -------------------------------- | ----------------- |
| `inep_matriculas_educacao_basica`    | Matrículas na educação básica    | 1.1, E (Total)    |
| `inep_matriculas_educacao_infantil`  | Matrículas na educação infantil  | 1.1, F            |
| `inep_matriculas_ensino_fundamental` | Matrículas no ensino fundamental | 1.1, I            |
| `inep_matriculas_ensino_medio`       | Matrículas no ensino médio       | 1.1, L            |
| `inep_escolas_educacao_basica`       | Escolas de educação básica       | 3.1, E (Total)    |

Notas do INEP: o mesmo aluno pode ter mais de uma matrícula; não inclui atividade complementar
nem AEE; só conta escolas em atividade e com ao menos uma matrícula. O cabeçalho das planilhas é
conferido a cada carga: se o leiaute mudar, a carga falha em vez de gravar a coluna errada. As
colunas de dados são as mesmas de 2019 a 2025; de 2019 a 2021 o cabeçalho das etapas fica uma
linha acima (e, na 3.1, o "Total" geral fica em E8), e o módulo confere cada ano no seu leiaute.
As notas de rodapé das duas tabelas têm o mesmo texto em todos os anos.
Célula não numérica vira `indisponivel`.

## MDS — MI Social (Cadastro Único, Bolsa Família e CadSUAS)

| Campo         | Valor                                                                              |
| ------------- | ---------------------------------------------------------------------------------- |
| Código        | `mds_misocial`                                                                     |
| Órgão         | Ministério do Desenvolvimento e Assistência Social (MDS), SAGICAD                  |
| Endereço      | https://aplicacoes.mds.gov.br/sagi/servicos/misocial                               |
| Acesso        | `?q=*:*&fq=codigo_ibge:220390&fl=<campos>&rows=1000&wt=json` (código de 6 dígitos) |
| Periodicidade | mensal (`anomes_s` = AAAAMM)                                                       |
| Licença       | portal do MDS sob CC BY-ND 3.0; números reproduzidos sem alteração, com citação    |

**Atenção:** o MDS não publica documentação dos campos deste serviço. O uso foi aprovado pelo
mantenedor em 16/12/2026, com estas salvaguardas: só campos de nome inequívoco; mês sem o campo
não é criado; zero explícito vira `indisponivel`; resposta incompleta ou de outro município faz
a carga falhar. O campo `pbf_vlr_repassado_d` tem defeito (repete o código do mês) e não é usado.

| Código                       | Nome                       | Campo                                        | Desde   |
| ---------------------------- | -------------------------- | -------------------------------------------- | ------- |
| `mds_cadunico_familias`      | Famílias no Cadastro Único | `cadun_qtd_familias_cadastradas_i`           | 08/2012 |
| `mds_cadunico_pessoas`       | Pessoas no Cadastro Único  | `cadun_qtd_pessoas_cadastradas_i`            | 08/2012 |
| `mds_bolsa_familia_familias` | Famílias no Bolsa Família  | `qtd_familias_beneficiarias_bolsa_familia_i` | 01/2004 |
| `mds_cras`                   | CRAS                       | `cadsuas_qtd_cras_i`                         | 07/2023 |
| `mds_creas`                  | CREAS                      | `cadsuas_qtd_creas_i`                        | 07/2023 |

Há meses sem dado no meio das séries (por exemplo, Bolsa Família entre novembro de 2021 e o
início de 2023, e CRAS/CREAS em parte de 2023 e 2024). O mês corrente costuma vir incompleto e só
entra quando o campo aparece.
