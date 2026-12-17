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
