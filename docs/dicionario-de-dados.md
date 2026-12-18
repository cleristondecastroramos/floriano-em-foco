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

## IBGE — Malha de setores censitários do Censo 2022 (mapa)

Usada só para desenhar o mapa (`/mapa`); não grava valores no banco. Gerada por
`npm run geo:malha` (`pipeline/geo/gerar-malha.ts`), que grava em `public/geo/`.

| Item               | Valor                                                                                                                                                                                                     |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Órgão              | IBGE                                                                                                                                                                                                      |
| Arquivo            | `PI_setores_CD2022.gpkg` (setores do Piauí), em `geoftp.ibge.gov.br/organizacao_do_territorio/malhas_territoriais/malhas_de_setores_censitarios__divisoes_intramunicipais/censo_2022/setores/gpkg/UF/PI/` |
| Conferência        | `PI_bairros_CD2022.gpkg` (bairros do IBGE) e contorno da API de malhas v3 (`/api/v3/malhas/municipios/2203909`, período 2022)                                                                             |
| Revisão do arquivo | publicado em 12/11/2024 (data do servidor do IBGE, gravada em `public/geo/metadados.json`)                                                                                                                |
| Referência         | SIRGAS 2000 (EPSG:4674), convertido para WGS 84                                                                                                                                                           |
| Licença            | dado público do IBGE; cite a fonte                                                                                                                                                                        |

Camadas em `public/geo/`:

| Arquivo            | Conteúdo                                                        | Campos                                       |
| ------------------ | --------------------------------------------------------------- | -------------------------------------------- |
| `municipio.json`   | contorno de Floriano (junção dos setores)                       | `codigo`, `nome`                             |
| `situacao.json`    | área urbana (104 setores) e rural (19 setores)                  | `codigo` (`2203909_urbana`/`_rural`), `nome` |
| `bairros.json`     | 40 bairros do IBGE, só na área urbana                           | `codigo` (10 dígitos), `nome`                |
| `setores.json`     | 123 setores, só como desenho (3 urbanos e 19 rurais sem bairro) | `codigo` (15 dígitos), `situacao`, `bairro`  |
| `aglomerados.json` | pontos dos 3 aglomerados rurais com nome, só como rótulo        | `nome`                                       |
| `metadados.json`   | fonte, data de publicação, simplificação e número de feições    |                                              |

## IBGE — Censo Demográfico 2022 (por bairro, por área e do município)

| Campo         | Valor                                                                                                             |
| ------------- | ----------------------------------------------------------------------------------------------------------------- |
| Código        | `ibge_censo_2022` (`pipeline/fontes/ibge-censo-2022.ts`)                                                          |
| Órgão         | IBGE                                                                                                              |
| Endereço      | https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/ e API de agregados v3 (SIDRA)                              |
| Periodicidade | decenal; os arquivos por bairro são revisados pelo IBGE de tempos em tempos (conferir uma vez por ano)            |
| Territórios   | 40 bairros do IBGE, área urbana (`2203909_urbana`), área rural (`2203909_rural`) e Floriano (`2203909`)           |
| Período       | 2022 (gravado como `2022-01-01`)                                                                                  |
| Licença       | dado público do IBGE; cite a fonte                                                                                |
| Execução      | manual, no computador: `npm run ingestao:censo` (baixa cerca de 17 MB de arquivos nacionais e guarda só Floriano) |

São **dois produtos do IBGE**, que não se misturam:

- **Por bairro:** "Agregados por setores censitários", na versão agregada por bairro
  (`Agregados_por_Bairro_csv/` e `..._Rendimento_do_Responsavel/`). CSV separado por `;`, em
  Latin-1, com vírgula decimal, uma linha por bairro (`CD_BAIRRO`). A ingestão guarda só as 40
  linhas de Floriano (`2203909001` a `2203909040`) e confere que todos os arquivos trazem os
  mesmos bairros.
- **Município e áreas urbana e rural:** tabelas oficiais do SIDRA com a classificação
  "Situação do domicílio" (1: Total, Urbana, Rural). Os números por área **não** são somas de
  setores ou bairros.

Arquivos por bairro usados (a data é a do arquivo no servidor do IBGE, gravada em cada valor, no
campo `observacao`):

| Arquivo (`ARQUIVOS`)                                                              | Revisão    | Variáveis usadas                                          |
| --------------------------------------------------------------------------------- | ---------- | --------------------------------------------------------- |
| `Agregados_por_bairros_basico_BR_20260520.zip`                                    | 20/05/2026 | `NM_BAIRRO`, `v0001`                                      |
| `Agregados_por_bairros_caracteristicas_domicilio1_BR_20261021.zip`                | 21/10/2026 | `V00001`, `V00005`                                        |
| `Agregados_por_bairros_caracteristicas_domicilio2_BR_20250417.zip`                | 17/04/2025 | `V00111`, `V00309`–`V00311`, `V00397`, `V00398`           |
| `Agregados_por_bairros_alfabetizacao_BR.zip`                                      | 12/11/2024 | `V00644`–`V00656`, `V00748`–`V00760`                      |
| `Agregados_por_bairros_demografia_BR.zip`                                         | 12/11/2024 | `V01007`, `V01008`, `V01031`–`V01033`, `V01040`, `V01041` |
| `Agregados_por_bairros_renda_responsavel_BR_20260508_csv.zip`                     | 08/05/2026 | `V06004`, `V06006`                                        |
| `Agregados_por_municipios_renda_responsavel_BR_20260508_csv.zip` (linha `CD_MUN`) | 08/05/2026 | `V06004`, `V06006` (valor do município)                   |

Significado das variáveis, segundo o dicionário do IBGE
(`dicionario_de_dados_agregados_por_setores_censitarios_20261113.xlsx` e
`dicionario_de_dados_renda_responsavel_20260508.xlsx`):

| Variável           | Significado                                                                                  |
| ------------------ | -------------------------------------------------------------------------------------------- |
| `v0001`            | total de pessoas                                                                             |
| `V00001`           | domicílios particulares permanentes ocupados (DPPO)                                          |
| `V00005`           | moradores em DPPO                                                                            |
| `V00111`           | DPPO com abastecimento de água principal pela rede geral de distribuição                     |
| `V00309`           | DPPO com esgoto pela rede geral ou pluvial                                                   |
| `V00310`, `V00311` | DPPO com fossa séptica ou fossa filtro, ligada e não ligada à rede                           |
| `V00397`, `V00398` | DPPO com lixo coletado no domicílio por serviço de limpeza e depositado em caçamba           |
| `V00644`–`V00656`  | pessoas de 15 anos ou mais, por faixa de idade (15–19 até 80 ou mais)                        |
| `V00748`–`V00760`  | pessoas alfabetizadas de 15 anos ou mais, nas mesmas faixas                                  |
| `V01007`, `V01008` | pessoas do sexo masculino e feminino                                                         |
| `V01031`–`V01033`  | pessoas de 0 a 4, 5 a 9 e 10 a 14 anos                                                       |
| `V01040`, `V01041` | pessoas de 60 a 69 anos e de 70 anos ou mais                                                 |
| `V06004`, `V06006` | rendimento nominal médio e mediano mensal das pessoas responsáveis por DPPO (com rendimento) |

Tabelas do SIDRA (`CONSULTAS`; localidade `N6[2203909]`, classificação 1 = situação do domicílio):

| Tabela | Variáveis e categorias                                                              | Indicadores                                  |
| ------ | ----------------------------------------------------------------------------------- | -------------------------------------------- |
| 9923   | 93 (população residente)                                                            | população                                    |
| 9922   | 381 (DPPO), 5930 (média de moradores)                                               | domicílios, moradores por domicílio          |
| 10091  | 2513 (taxa de alfabetização), idade 15 anos ou mais                                 | alfabetização                                |
| 10097  | 9175 (índice de envelhecimento), 10613 (idade mediana), 8845 (razão de sexo)        | envelhecimento, idade mediana, razão de sexo |
| 10103  | 381, abastecimento de água: Total e Rede geral                                      | água da rede geral                           |
| 10099  | 381, esgotamento (Total e rede, pluvial ou fossa séptica) e lixo (Total e coletado) | esgoto e lixo                                |

**Sem recorte urbano/rural oficial** (não publicados): rendimento do responsável (a tabela 10295
não tem situação do domicílio e a 10315 só existe para o Brasil) e cor ou raça por situação. Por
isso o rendimento aparece só por bairro e para o município.

Indicadores (eixo `contexto`, exceto a alfabetização, que fica em `educacao`):

| Código                                 | Unidade                 | Por bairro (arquivos)                                  | Município e áreas (SIDRA)  |
| -------------------------------------- | ----------------------- | ------------------------------------------------------ | -------------------------- |
| `censo_populacao`                      | pessoas                 | `v0001`                                                | 9923                       |
| `censo_domicilios`                     | domicílios              | `V00001`                                               | 9922, var. 381             |
| `censo_moradores_por_domicilio`        | moradores (2 casas)     | `V00005 ÷ V00001`                                      | 9922, var. 5930            |
| `censo_alfabetizacao_15_mais`          | %                       | `100 × Σ V00748–V00760 ÷ Σ V00644–V00656`              | 10091                      |
| `censo_agua_rede_geral`                | %                       | `100 × V00111 ÷ V00001`                                | 10103 (rede geral ÷ total) |
| `censo_esgoto_rede_ou_fossa_septica`   | %                       | `100 × (V00309 + V00310 + V00311) ÷ V00001`            | 10099 (categoria ÷ total)  |
| `censo_lixo_coletado`                  | %                       | `100 × (V00397 + V00398) ÷ V00001`                     | 10099 (categoria ÷ total)  |
| `censo_indice_envelhecimento`          | idosos por 100 jovens   | `100 × (V01040 + V01041) ÷ (V01031 + V01032 + V01033)` | 10097, var. 9175           |
| `censo_razao_sexo`                     | homens por 100 mulheres | `100 × V01007 ÷ V01008`                                | 10097, var. 8845           |
| `censo_idade_mediana`                  | anos                    | — (não existe por bairro)                              | 10097, var. 10613          |
| `censo_rendimento_medio_responsavel`   | R$                      | `V06004`                                               | só município (`CD_MUN`)    |
| `censo_rendimento_mediano_responsavel` | R$                      | `V06006`                                               | só município (`CD_MUN`)    |

Regras e limitações:

- Símbolos: `X` (sigilo) → `suprimido`, e o sigilo passa para os indicadores calculados com ele;
  denominador zero → `indisponivel`; qualquer outro símbolo interrompe a ingestão. Em 2022 nenhum
  valor de Floriano veio suprimido.
- A soma dos 40 bairros (54.610 pessoas) fica abaixo da área urbana oficial (55.966): três
  setores urbanos não pertencem a bairro nenhum. Os agregados por setor contam moradores em
  domicílios, e o SIDRA conta a população residente; por isso há pequenas diferenças entre os
  dois produtos (ex.: índice de envelhecimento do município 74,63 pelos agregados e 74,71 pelo
  SIDRA). O site sempre usa o SIDRA para o município e as áreas.
- Rendimento em reais de 2022, sem correção pela inflação, só de quem tem rendimento.

## IPS Brasil — Índice de Progresso Social

> **Licença.** Dados republicados com autorização do IPS Brasil, com a condição de **citar a fonte
> e a edição e trazer link para o IPS Brasil** (`ipsbrasil.org.br`) em toda tela com valores do
> IPS (`citacaoIps` em `src/lib/ips.ts` e `src/features/ips/citacao.tsx`). Os relatórios
> metodológicos são CC BY 4.0.

| Campo         | Valor                                                                                              |
| ------------- | -------------------------------------------------------------------------------------------------- |
| Código        | `ips_brasil` (`pipeline/fontes/ips-brasil.ts` e `ips-brasil-itens.ts`)                             |
| Órgão         | Imazon, Amazônia 2030, Fundación Avina, Anattá e Social Progress Imperative                        |
| Endereço      | https://ipsbrasil.org.br/explore/data (exportação em CSV por edição) e página do município (farol) |
| Periodicidade | anual (uma edição por ano: 2024, 2025, 2026)                                                       |
| Territórios   | só Floriano (`2203909`)                                                                            |
| Período       | ano da edição (`2026-01-01` = IPS Brasil 2026); cada edição usa dados de anos anteriores           |
| Eixo          | `contexto`, com página própria (`/ips`); fica fora dos cartões da home                             |
| Licença       | autorização do IPS Brasil: citar a fonte e a edição, com link para o IPS Brasil                    |
| Execução      | manual, no computador: `npm run ingestao:ips` (a cada edição nova)                                 |

**Arquivos.** O CSV de cada edição sai de
`https://ipsbrasil.org.br/explore/data/export?edition_id=<id>` (ids em `ARQUIVOS`): separado por
vírgula, UTF-8 com BOM, uma linha por município (5.570), ponto decimal. **Não traz o código do
IBGE**: Floriano é achado por `Município = Floriano` e `UF = PI`, e a linha tem de ser única. O
XLSX do mesmo portal **não é usado**: nele, mais de 13 mil células viraram números de data do
Excel (a mortalidade infantil de Floriano em 2026 aparece como 46340; no CSV, 14,11).

**Estrutura.** Índice geral → 3 dimensões → 12 componentes (notas de 0 a 100) → indicadores
(53 em 2024, 57 em 2025 e 2026), ligados por `indicadores.pai_codigo`. Os nomes das colunas
mudam entre edições (maiúsculas e redação); `ips-brasil-itens.ts` dá o nome exato de cada
edição para um código estável. Coluna nova ou renomeada interrompe a carga. Mudanças de medida
viram indicadores separados: `ips_enem_media` (só 2024) e `ips_enem_mediana` (2025 e 2026).
Só em 2024: Trabalho Infantil. Só em 2025 e 2026: Famílias em Situação de Rua, Resposta a
Processos Familiares e Previdenciários e IVCAD.

**Unidade e sentido.** Conferidos no Anexo II ("Limites superiores e inferiores") e nas fichas
do Anexo I de cada relatório metodológico; `maiorMelhor` segue a coluna "Indicador invertido
para cálculo do IPS?". O valor é o do CSV, sem transformação. Quando os valores publicados não
cabem na unidade do relatório, o valor é gravado como `indisponivel`, com o motivo em
`observacao` e sem o número:

| Indicador                           | Edição      | Motivo                                                                |
| ----------------------------------- | ----------- | --------------------------------------------------------------------- |
| `ips_qualidade_internet_movel`      | 2024        | o relatório dá "porcentagem de quedas", o contrário do indicador      |
| `ips_mortalidade_15_50`             | 2024 e 2025 | valores de 0,2 a 8,3, fora da escala de óbitos por 100 mil habitantes |
| `ips_resposta_processos_familiares` | 2026        | valores de 3,7 a 92,9, fora da escala de dias (limite de 2.368)       |
| `ips_congestionamento_processos`    | 2026        | valores até 381,6, fora da escala de 0 a 100%                         |

**Farol** (`valores.farol`: `forte`, `neutro`, `fraco`, `sem_informacao`). Compara Floriano com
50 municípios da mesma faixa de PIB per capita: forte ou fraco quando o resultado está a mais de
um desvio padrão da média do grupo. Não está no CSV nem no XLSX, e não dá para recalculá-lo
pelo CSV (testamos; o resultado diverge do oficial). Foi lido na página do município
(`/explore/scorecard/2203909?year=AAAA`) e gravado em `pipeline/fontes/dados/ips-farol.json`,
com a data da consulta, a nota mostrada na página (a carga confere com o CSV) e a lista oficial
do grupo de comparação, que vai na `observacao` do índice. A interface sempre mostra o farol com
texto e com essa explicação.

**Comparabilidade.** O próprio IPS avisa que as edições 2024, 2025 e 2026 não são estritamente
comparáveis. Por isso as páginas do IPS mostram uma tabela por edição, sem gráfico de linha, e
o aviso aparece em toda tela com mais de uma edição.

## IBGE — Economia e trabalho (SIDRA)

Quatro fontes do IBGE, todas lidas pela API de agregados v3 só para Floriano (`N6[2203909]`),
com o código comum em `pipeline/fontes/sidra.ts`. Indicadores no eixo **`economia`** (aba
"Economia e trabalho", criada pela migração `20261221120000_eixo_economia.sql`), anuais.
Licença: dado público do IBGE; as tabelas não indicam licença específica. Carga automática,
toda segunda-feira (GitHub Actions). Tabelas e códigos conferidos nos metadados em 17/12/2026.

Símbolos do SIDRA: `X` → suprimido; `...` (não disponível) e `..` (não se aplica) **não geram
linha**, porque o IBGE não publicou o número; outros símbolos (como `-`) → indisponível.
Valores em reais são correntes, sem correção pela inflação.

| Fonte (código)        | Tabela | Indicador                        | Variável (categoria) | Unidade          | Períodos  |
| --------------------- | ------ | -------------------------------- | -------------------- | ---------------- | --------- |
| `ibge_pib_municipios` | 5938   | `ibge_pib`                       | 37 ÷ 1.000           | milhões de reais | 2002–2023 |
|                       |        | `ibge_vab_agropecuaria`          | 516                  | %                | 2002–2021 |
|                       |        | `ibge_vab_industria`             | 520                  | %                | 2002–2021 |
|                       |        | `ibge_vab_servicos`              | 6574                 | %                | 2002–2021 |
|                       |        | `ibge_vab_administracao_publica` | 528                  | %                | 2002–2021 |
| `ibge_cempre`         | 9509   | `ibge_cempre_unidades_locais`    | 706                  | unidades locais  | 2022–2024 |
|                       |        | `ibge_cempre_pessoal_ocupado`    | 707                  | pessoas          | 2022–2024 |
|                       |        | `ibge_cempre_assalariados`       | 708                  | pessoas          | 2022–2024 |
|                       |        | `ibge_cempre_salario_medio`      | 1606                 | salários mínimos | 2022–2024 |
| `ibge_pam`            | 5457   | `ibge_pam_valor_lavouras`        | 215 (782: 0) ÷ 1.000 | milhões de reais | 2002–2025 |
| `ibge_ppm`            | 74     | `ibge_ppm_valor_producao_animal` | 215 (80: 0) ÷ 1.000  | milhões de reais | 2002–2025 |
|                       | 3939   | `ibge_ppm_bovinos`               | 105 (79: 2670)       | cabeças          | 2002–2025 |
|                       |        | `ibge_ppm_caprinos`              | 105 (79: 2681)       | cabeças          | 2002–2025 |
|                       |        | `ibge_ppm_ovinos`                | 105 (79: 2677)       | cabeças          | 2002–2025 |
|                       |        | `ibge_ppm_suinos`                | 105 (79: 32794)      | cabeças          | 2002–2025 |
|                       |        | `ibge_ppm_galinaceos`            | 105 (79: 32796)      | cabeças          | 2002–2025 |

**Setores do PIB.** Para Floriano, a tabela 5938 traz a participação das atividades no valor
adicionado só até 2021 (2022 e 2023 vêm como `...`).

**CEMPRE.** O IBGE mudou o método do Cadastro Central de Empresas em 2022 (Floriano: 1.856
unidades locais em 2021 na tabela 1685 e 3.045 em 2022 na tabela 9509). Por decisão do projeto, a
série antiga não é publicada: as duas não se comparam.

**PAM e PPM.** As tabelas começam em 1974, com moedas anteriores ao real até 1993; usamos de
2002 em diante, como o PIB.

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

## INEP — Ideb

| Campo         | Valor                                                                                               |
| ------------- | --------------------------------------------------------------------------------------------------- |
| Código        | `inep_ideb`                                                                                         |
| Órgão         | INEP                                                                                                |
| Endereço      | https://www.gov.br/inep/pt-br/areas-de-atuacao/pesquisas-estatisticas-e-indicadores/ideb/resultados |
| Acesso        | um `.zip` por etapa (8 a 25 MB), com a série inteira; resultados por município                      |
| Periodicidade | a cada dois anos (anos ímpares); granularidade `bienal`                                             |
| Anos          | 2005 a 2025 (ensino médio por município: 2017 a 2025)                                               |
| Licença       | portal do INEP sob CC BY-ND 3.0; números reproduzidos sem alteração, com citação                    |

Rede **pública** (estadual, municipal e federal juntas), como o INEP divulga o resultado do
município; escolas privadas não entram no Ideb municipal. Unidade: pontos de 0 a 10, uma casa
decimal.

| Código                    | Nome                   | Arquivo                                        |
| ------------------------- | ---------------------- | ---------------------------------------------- |
| `inep_ideb_anos_iniciais` | Ideb dos anos iniciais | `divulgacao_anos_iniciais_municipios_2025.zip` |
| `inep_ideb_anos_finais`   | Ideb dos anos finais   | `divulgacao_anos_finais_municipios_2025.zip`   |
| `inep_ideb_ensino_medio`  | Ideb do ensino médio   | `divulgacao_ensino_medio_municipios_2025.zip`  |

A coluna de cada edição muda de etapa para etapa: o módulo a acha pelo título "IDEB <ano>" da
linha 7 e confere o código `VL_OBSERVADO_<ano>`. "-" (índice não calculado) vira `indisponivel`;
qualquer outra marca faz a carga falhar. O Ideb 2021 foi afetado pela pandemia (nota informativa
do INEP), o que consta nas limitações de cada indicador.

## INEP — Taxas de Rendimento Escolar

| Campo         | Valor                                                                                                                |
| ------------- | -------------------------------------------------------------------------------------------------------------------- |
| Código        | `inep_taxas_rendimento`                                                                                              |
| Órgão         | INEP                                                                                                                 |
| Endereço      | https://www.gov.br/inep/pt-br/acesso-a-informacao/dados-abertos/indicadores-educacionais/taxas-de-rendimento-escolar |
| Acesso        | um `.zip` por ano (cerca de 30 MB), planilha de municípios                                                           |
| Periodicidade | anual (Censo Escolar)                                                                                                |
| Anos          | 2019 a 2025 (cabeçalho conferido em cada ano; igual em todos)                                                        |
| Licença       | portal do INEP sob CC BY-ND 3.0; números reproduzidos sem alteração, com citação                                     |

Todas as redes e as zonas urbana e rural juntas (linha com localização "Total" e dependência
administrativa "Total"). Unidade: %, uma casa decimal.

| Código                         | Nome                        | Coluna |
| ------------------------------ | --------------------------- | ------ |
| `inep_aprovacao_anos_iniciais` | Aprovação nos anos iniciais | I      |
| `inep_aprovacao_anos_finais`   | Aprovação nos anos finais   | J      |
| `inep_aprovacao_ensino_medio`  | Aprovação no ensino médio   | T      |
| `inep_abandono_anos_iniciais`  | Abandono nos anos iniciais  | AS     |
| `inep_abandono_anos_finais`    | Abandono nos anos finais    | AT     |
| `inep_abandono_ensino_medio`   | Abandono no ensino médio    | BD     |

Aprovação, reprovação e abandono somam 100% em cada etapa; a reprovação não é publicada aqui.
"--" (etapa sem matrícula) vira `indisponivel`; qualquer outra marca faz a carga falhar.

## Tesouro Nacional — Siconfi (finanças públicas)

| Campo         | Valor                                                                                                     |
| ------------- | --------------------------------------------------------------------------------------------------------- |
| Código        | `tesouro_siconfi` (`pipeline/fontes/tesouro-siconfi.ts`)                                                  |
| Órgão         | Tesouro Nacional (dados informados pela prefeitura)                                                       |
| Endereço      | API de dados abertos do Siconfi: `https://apidatalake.tesouro.gov.br/ords/siconfi/tt/` (`dca` e `rreo`)   |
| Periodicidade | anual (contas do ano entregues até abril; RREO do 6º bimestre até janeiro); retificações possíveis        |
| Território    | só Floriano (`id_ente=2203909`)                                                                           |
| Período       | exercício (`2024-01-01` = ano de 2024)                                                                    |
| Licença       | **ODbL** (conjuntos `api-dca-entes` e `api-rreo-entes` do Tesouro Transparente, conferidos em 17/12/2026) |
| Execução      | automática, toda segunda-feira (GitHub Actions)                                                           |

**Licença ODbL.** Exige atribuição e que bases derivadas sejam oferecidas sob a mesma licença. A
licença fica em `fontes.licenca`, e cada valor traz na `observacao` (que vai para o CSV) a
origem: "Siconfi/Tesouro Nacional, DCA 2024 (Anexo I-E, despesa liquidada), licença ODbL".

**Despesa por função** — DCA (Declaração de Contas Anuais), Anexo I-E, coluna "Despesas
Liquidadas", de 2015 em diante. O total é a linha "Despesas Exceto Intraorçamentárias" (até 2016
o rótulo vinha entre parênteses). As funções aparecem uma vez, sem as intraorçamentárias.

| Indicador                                  | Aba         | Unidade          | Fórmula                                    |
| ------------------------------------------ | ----------- | ---------------- | ------------------------------------------ |
| `tesouro_despesa_total`                    | Contexto    | milhões de reais | total ÷ 1.000.000                          |
| `tesouro_despesa_saude`                    | Saúde       | milhões de reais | função 10 – Saúde ÷ 1.000.000              |
| `tesouro_despesa_saude_participacao`       | Saúde       | %                | 100 × função 10 ÷ total                    |
| `tesouro_despesa_educacao`                 | Educação    | milhões de reais | função 12 – Educação ÷ 1.000.000           |
| `tesouro_despesa_educacao_participacao`    | Educação    | %                | 100 × função 12 ÷ total                    |
| `tesouro_despesa_assistencia`              | Assistência | milhões de reais | função 08 – Assistência Social ÷ 1.000.000 |
| `tesouro_despesa_assistencia_participacao` | Assistência | %                | 100 × função 08 ÷ total                    |

Valores em reais correntes, sem correção pela inflação.

**Mínimos legais** — RREO (Relatório Resumido da Execução Orçamentária) do 6º bimestre, Anexo 14
(demonstrativo simplificado), coluna "% Aplicado Até o Bimestre"; o mínimo do ano ("% Mínimo a
Aplicar no Exercício") vai na `observacao`. Para Floriano essas linhas só existem de **2023** em
diante. Os mínimos da **educação** (25% em MDE e 70% do Fundeb) vêm do SIOPE (`fnde_siope`, de
2008 em diante); os do Siconfi foram retirados pela migração
`20261226120000_remove_minimos_educacao_siconfi.sql` para não haver dois números para a mesma
coisa.

| Indicador              | Aba   | Conta (`cod_conta`, início)                                 | Mínimo |
| ---------------------- | ----- | ----------------------------------------------------------- | ------ |
| `tesouro_minimo_saude` | Saúde | `AplicacaoTotalDasDespesasComAcoesEServicosPublicosDeSaude` | 15%    |

Exercício ainda não entregue vem vazio da API e não gera valor. Conta ausente ou repetida num
exercício entregue interrompe a carga.

## FNDE — SIOPE (aplicação mínima em educação)

| Campo         | Valor                                                                                                                                              |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Código        | `fnde_siope` (`pipeline/fontes/fnde-siope.ts`)                                                                                                     |
| Órgão         | Fundo Nacional de Desenvolvimento da Educação (FNDE), a partir do que o município declara                                                          |
| Endereço      | serviço OData `www.fnde.gov.br/olinda-ide/servico/DADOS_ABERTOS_SIOPE/versao/v1/odata`, função `Indicadores_Siope(Ano_Consulta, Num_Peri, Sig_UF)` |
| Periodicidade | anual até 2016 (período 1); bimestral de 2017 em diante (usamos o 6º bimestre)                                                                     |
| Território    | só Floriano (`COD_MUNI` = `220390`, código IBGE sem o dígito verificador)                                                                          |
| Licença       | **Open Data Commons Open Database License (ODbL)** (dados.gov.br): citar o FNDE e manter a mesma licença em bases derivadas                        |
| Execução      | automática, toda segunda-feira (GitHub Actions); uma consulta pequena por ano                                                                      |

Os indicadores são os **calculados pelo FNDE**; não recalculamos nada. A consulta filtra no
servidor o município e os indicadores `COD_EXIB` 1.1 e 1.2. Só entram anos fechados; o último ano
pode faltar (ainda não declarado). Um ano antigo sem declaração fica **indisponível**.

**Conferência.** O nome oficial do indicador tem de continuar o mesmo (ele ganhou referências a
portarias ao longo dos anos, e o mínimo do Fundeb mudou de 60% para 70% em 2021); valor que não
seja um número não negativo, linha de outro ano, período ou município param a carga. O nome
oficial do ano fica na observação de cada valor.

| Indicador                  | `COD_EXIB` | O que mede                                                             | Anos      |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | --------- |
| `siope_mde`                | 1.1        | % das receitas de impostos e transferências aplicado em MDE (mín. 25%) | 2008–2025 |
| `siope_fundeb_remuneracao` | 1.2        | % do Fundeb na remuneração (mín. 60% até 2020; 70% desde 2021)         | 2008–2025 |

Eixo **`educacao`**. Muitos outros indicadores do SIOPE vêm como `0` onde o zero não faz sentido
(por exemplo, despesa com pessoal), por isso só usamos esses dois.

**SIOPS (saúde): adiado.** Em 18/12/2026 a API pública do SIOPS
(`siops-consulta-publica-api.saude.gov.br`) estava sem documentação no ar, e o Fundo Nacional de
Saúde só publicava receitas e despesas brutas, sem licença indicada. Entra quando houver fonte
aberta documentada com os indicadores municipais.

## TSE — eleitores aptos e abstenção (participação)

| Campo         | Valor                                                                                                                                           |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Código        | `tse_eleicoes` (`pipeline/fontes/tse-eleicoes.ts`)                                                                                              |
| Órgão         | Tribunal Superior Eleitoral (TSE)                                                                                                               |
| Endereço      | `cdn.tse.jus.br/estatistica/sead/odsele/detalhe_votacao_munzona/detalhe_votacao_munzona_<ANO>.zip` ("Detalhe da apuração por município e zona") |
| Periodicidade | a cada eleição (anos pares); 1º turno                                                                                                           |
| Território    | só Floriano (código TSE `10774`; código IBGE `2203909`)                                                                                         |
| Licença       | **Creative Commons Atribuição** (Portal de Dados Abertos do TSE)                                                                                |
| Execução      | automática, toda segunda-feira (GitHub Actions); lê cerca de 25 KB por eleição                                                                  |

**Leitura.** De cada zip lemos só `detalhe_votacao_munzona_<ANO>_PI.csv` (Latin 1, `;`, texto
entre aspas; ver o `leiame.pdf` do próprio zip), por pedidos de faixa (`pipeline/zip-remoto.ts`).
Ficam as linhas de Floriano com eleição ordinária (`CD_TIPO_ELEICAO` = 2), 1º turno, sem voto em
trânsito e do cargo de referência: prefeito (`CD_CARGO` 11) nas eleições municipais e governador
(`CD_CARGO` 3) nas gerais. As zonas eleitorais (9 e, em vários anos, 61) são somadas.

**Conferência.** Em cada zona, comparecimento + abstenções tem de ser igual aos aptos. Valores
`-1` (`#NULO`) ou `-3` (`#NE`), zona repetida ou código de município com outro nome param a carga.
Só a eleição do ano corrente pode faltar (ainda não aconteceu ou não foi publicada).

| Indicador             | Cálculo (1º turno)                                 | Unidade   | Anos               |
| --------------------- | -------------------------------------------------- | --------- | ------------------ |
| `tse_eleitores_aptos` | soma de `QT_APTOS` das zonas                       | eleitores | 1994–2026 (bienal) |
| `tse_abstencao`       | soma de `QT_ABSTENCOES` ÷ soma de `QT_APTOS` × 100 | %         | 1994–2026 (bienal) |

Eixo **`participacao`** (aba "Participação", migração `20261225120000_eixo_participacao.sql`).
Nada sobre candidatos ou partidos é lido nem gravado.

## Anatel — acessos de internet fixa e celular (conectividade)

| Campo         | Valor                                                                                                                       |
| ------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Código        | `anatel_acessos` (`pipeline/fontes/anatel-acessos.ts`)                                                                      |
| Órgão         | Agência Nacional de Telecomunicações (Anatel), dados informados pelas prestadoras                                           |
| Endereço      | `www.anatel.gov.br/dadosabertos/paineis_de_dados/acessos/` (`acessos_banda_larga_fixa.zip` e `acessos_telefonia_movel.zip`) |
| Periodicidade | mensal; usamos a situação em **dezembro** de cada ano                                                                       |
| Território    | só Floriano (`Código IBGE Município` = `2203909`)                                                                           |
| Licença       | **Creative Commons Atribuição** (dados.gov.br)                                                                              |
| Execução      | automática, toda segunda-feira (GitHub Actions); lê cerca de 130 MB e leva cerca de 1 min                                   |

**Leitura por faixas.** Os zips têm 1,1 GB e 3,3 GB. `pipeline/zip-remoto.ts` lê o índice do zip
e baixa só as entradas usadas, com o cabeçalho HTTP `Range` (aceita ZIP64):

- banda larga fixa: todos os `Acessos_Banda_Larga_Fixa_*_Colunas.csv` (um mês por coluna,
  `AAAA-MM`; a ordem das colunas muda entre arquivos, por isso cada uma é achada pelo nome);
- celular: os `Acessos_Telefonia_Movel_AAAA_2S_Colunas.csv` de 2022 em diante (o 2º semestre tem
  dezembro); o semestre em curso, ainda sem dezembro, é ignorado;
- os totais nacionais `Acessos_Banda_Larga_Fixa_Total.csv`, `Acessos_Telefonia_Movel_Total.csv`
  e `Acessos_Telefonia_Movel_Pre_Pos_Total.csv`.

**Conferência.** Em cada dezembro, a soma de todas as linhas do país tem de bater com o total
nacional publicado no mesmo zip; se não bater, a carga para. O total oficial de linhas de
celular exclui chips de máquinas (`M2M`) e pontos de serviço (`PONTO_DE_SERVICO`): somamos só
`VOZ+DADOS`, `DADOS` e `VOZ`, e um tipo de produto desconhecido também para a carga. Células
vazias valem zero (a Anatel deixa em branco o que não existe).

**Celular só desde 2022.** Em agosto de 2022 a contagem de Floriano cai de cerca de 266 mil para
94 mil linhas; os números anteriores não são comparáveis.

| Indicador                            | Cálculo (dezembro)                                    | Unidade | Anos      |
| ------------------------------------ | ----------------------------------------------------- | ------- | --------- |
| `anatel_banda_larga_acessos`         | soma dos acessos de banda larga fixa de Floriano      | acessos | 2007–2025 |
| `anatel_banda_larga_fibra`           | acessos com `Meio de Acesso` = `Fibra` ÷ total × 100  | %       | 2007–2025 |
| `anatel_banda_larga_alta_velocidade` | acessos na faixa `> 34Mbps` ÷ total × 100             | %       | 2007–2025 |
| `anatel_celular_linhas`              | linhas `VOZ+DADOS`, `DADOS` e `VOZ` de Floriano       | linhas  | 2022–2025 |
| `anatel_celular_5g`                  | linhas com `Tecnologia Geração` = `5G` ÷ linhas × 100 | %       | 2022–2025 |

Eixo **`conectividade`** (aba "Conectividade", migração `20261224120000_eixo_conectividade.sql`).
Não usamos o arquivo de densidades da Anatel: para Floriano ele tem meses zerados e anos
faltando.

## INPE — focos de queimada (meio ambiente)

| Campo         | Valor                                                                                            |
| ------------- | ------------------------------------------------------------------------------------------------ |
| Código        | `inpe_queimadas` (`pipeline/fontes/inpe-queimadas.ts`)                                           |
| Órgão         | Instituto Nacional de Pesquisas Espaciais (INPE), Programa Queimadas                             |
| Endereço      | `dataserver-coids.inpe.br/queimadas/queimadas/focos/csv/anual/` (CSV dentro de `.zip`)           |
| Periodicidade | anual (o ano fechado sai no início do ano seguinte)                                              |
| Território    | só Floriano (registros com `estado` PIAUÍ e `municipio` FLORIANO)                                |
| Licença       | **sem licença escrita**; gratuitos para qualquer pessoa, com citação ABNT (perguntas frequentes) |
| Execução      | automática, toda segunda-feira (GitHub Actions); baixa cerca de 15 MB                            |

**Arquivos.** Um por ano, do satélite de referência (AQUA, sensor MODIS, desde julho de 2002; a
série começa em 2003). Usa o arquivo do Piauí (`EstadosBr_sat_ref/PI/focos_br_pi_ref_AAAA.zip`)
e, se ele não existe, o do Brasil (`Brasil_sat_ref/focos_br_ref_AAAA.zip`). Só anos completos:
o ano anterior ao atual pode faltar (ainda não publicado); qualquer ano mais antigo que falte
interrompe a carga. Colunas diferentes de `id_bdq,foco_id,lat,lon,data_pas,pais,estado,municipio,bioma`
também interrompem.

| Indicador             | Cálculo                                             | Unidade | Anos      |
| --------------------- | --------------------------------------------------- | ------- | --------- |
| `inpe_focos_queimada` | contagem dos registros de Floriano no arquivo anual | focos   | 2003–2025 |

Eixo **`meio_ambiente`** (aba "Meio ambiente", migração `20261223120000_eixo_meio_ambiente.sql`).
A `observacao` de cada valor diz de qual arquivo veio a contagem.

## MapBiomas — cobertura e uso da terra e perda de vegetação nativa (meio ambiente)

| Campo         | Valor                                                                                    |
| ------------- | ---------------------------------------------------------------------------------------- |
| Código        | `mapbiomas` (`pipeline/fontes/mapbiomas.ts`; textos e citação em `src/lib/mapbiomas.ts`) |
| Órgão         | Projeto MapBiomas                                                                        |
| Endereço      | `brasil.mapbiomas.org/downloads/estatisticas/` (tabelas municipais em `.xlsx`)           |
| Periodicidade | uma coleção por ano; **cada coleção revê toda a série**                                  |
| Território    | só Floriano (`geocode` 2203909), somando as linhas da Caatinga e do Cerrado              |
| Licença       | **CC BY 4.0**, uso mediante referência, com a citação exigida (coleção e data de acesso) |
| Execução      | manual, no computador, uma vez por coleção: `npm run ingestao:mapbiomas` (ver ingestão)  |

**Arquivos (Coleção 11, 1985–2025).** Cobertura: `MAPBIOMAS_BRAZIL-COL.11-BIOME_STATE_MUNICIPALITY.xlsx`
(dentro de um `.zip` no Google Drive), aba `COVERAGE_11`, uma linha por bioma, município e
classe, com hectares por ano (`y1985` a `y2025`). Perda:
`MAPBIOMAS-BRAZIL-DEFORESTATION-ANNUAL-MUNICIPALITY-COLLECTION_11.xlsx`, aba
`ANNUAL_DEFORESTATION`, com `TRANSITION_CLASS_ID` 4 (perda de vegetação primária) e 6 (de
secundária) e hectares de `y1987` a `y2025`. A carga só monta as linhas que citam o código de
Floriano (a planilha de cobertura tem cerca de 170 MB de XML).

| Indicador                          | Classes da legenda (Coleção 11)                                       | Unidade | Anos      |
| ---------------------------------- | --------------------------------------------------------------------- | ------- | --------- |
| `mapbiomas_vegetacao_nativa`       | 3 + 4 + 12 (formações florestal, savânica e campestre)                | ha      | 1985–2025 |
| `mapbiomas_perda_vegetacao_nativa` | transições 4 + 6 da tabela de perda                                   | ha      | 1987–2025 |
| `mapbiomas_formacao_florestal`     | 3                                                                     | ha      | 1985–2025 |
| `mapbiomas_formacao_savanica`      | 4                                                                     | ha      | 1985–2025 |
| `mapbiomas_formacao_campestre`     | 12                                                                    | ha      | 1985–2025 |
| `mapbiomas_pastagem`               | 15                                                                    | ha      | 1985–2025 |
| `mapbiomas_agricultura`            | 18 e todas as subclasses (19, 20, 35, 36, 39, 40, 41, 46, 47, 48, 62) | ha      | 1985–2025 |
| `mapbiomas_mosaico_de_usos`        | 21 (categoria própria, sem somar a pasto ou agricultura)              | ha      | 1985–2025 |
| `mapbiomas_area_urbanizada`        | 24                                                                    | ha      | 1985–2025 |
| `mapbiomas_rio_lago`               | 33                                                                    | ha      | 1985–2025 |

**Decisões do mantenedor (18/12/2026).** Nomes oficiais da legenda ("Formação florestal", não
"Floresta"), agrupados em "Vegetação nativa" com as formações savânica e campestre; campo
alagado (11) e afloramento rochoso (29) ficam fora do grupo. O mosaico de usos é categoria
própria, com a descrição oficial da legenda (Caatinga e Cerrado) no selo de limitação. A perda
conta só as transições de classes nativas para usos antrópicos no mapa de cobertura, como faz a
tabela oficial de perda (o agrupamento "Native Vegetation" do MapBiomas inclui o campo alagado);
primária e secundária são somadas. **Fase futura possível:** separar a perda de vegetação
primária e secundária e mostrar a vegetação secundária, que é outro produto, com outro período.

**Último ano.** A perda de 2025 segue o apêndice oficial "Native Vegetation Loss and Secondary
Vegetation – Appendix", Coleção 11, versão 1 (outubro de 2026), seção 2.2.6: a regra usa três
anos anteriores de vegetação, mas não tem o ano seguinte para confirmar o uso antrópico, e os
eventos perto do fim da série "may be revised when additional annual observations become
available". Para a cobertura, a nota metodológica geral não traz explicação própria; o aviso diz
só que o último ano pode ser revisto em coleções futuras.

**Uma coleção por vez.** A `observacao` de cada valor registra a coleção e a data de acesso
(`Coleção 11 do MapBiomas, acesso em 18/12/2026.`); a página do indicador e a coluna `citacao`
do CSV montam a partir dela a citação exigida. A carga recusa coleção fora de `COLECOES`, perda
de outra coleção que a da cobertura, classe fora da legenda e área total que muda entre os anos.
Cada carga regrava a série inteira, então valores de coleções diferentes nunca convivem.

## Ministério das Cidades — SINISA (saneamento)

| Campo         | Valor                                                                                        |
| ------------- | -------------------------------------------------------------------------------------------- |
| Código        | `sinisa` (`pipeline/fontes/sinisa.ts`)                                                       |
| Órgão         | Ministério das Cidades (dados informados pela prestadora de água e esgoto e pela prefeitura) |
| Endereço      | página "Resultados SINISA" do Ministério das Cidades (planilhas `.xlsx` dentro de `.zip`)    |
| Periodicidade | anual (divulgação em dezembro do ano seguinte ao de referência)                              |
| Território    | só Floriano (linha com código `2203909` em cada aba)                                         |
| Licença       | **CC BY-ND 3.0** (licença do portal gov.br; as planilhas não indicam licença própria)        |
| Execução      | manual, no computador, uma vez por ano: `npm run ingestao:sinisa` (baixa cerca de 50 MB)     |

**Sem transformação.** Pela licença sem derivações, os valores são copiados como publicados,
sem recalcular nem somar; só a representação binária do `.xlsx` é arredondada a 2 casas (ex.:
`159.55000000000001` → `159.55`). Cada valor traz na `observacao` a sigla, o ano e a licença.
Células "Não Calc." ou em branco → `indisponivel`, com o texto original na `observacao`.

**Anos.** Floriano está nas planilhas de água e de esgoto de referência **2023** (prestadora
AGESPISA), mas não nas de referência 2024. Resíduos sólidos: referência **2024** (a de 2023 só
existe em `.rar`). Cada indicador é achado pela sigla na linha de códigos da aba, não pela
posição da coluna.

| Indicador                               | Sigla   | Planilha (aba)                       | Unidade                   | Ano  |
| --------------------------------------- | ------- | ------------------------------------ | ------------------------- | ---- |
| `sinisa_agua_populacao_atendida`        | IAG0001 | Água, Base Municipal (Atendimento)   | %                         | 2023 |
| `sinisa_agua_populacao_urbana_atendida` | IAG0002 | Água, Base Municipal (Atendimento)   | %                         | 2023 |
| `sinisa_agua_perdas`                    | IAG2013 | Água (Estruturais e Operacionais)    | %                         | 2023 |
| `sinisa_agua_consumo_per_capita`        | IAG2006 | Água (Estruturais e Operacionais)    | litros por pessoa por dia | 2023 |
| `sinisa_esgoto_populacao_atendida`      | IES0001 | Esgoto, Base Municipal (Atendimento) | %                         | 2023 |
| `sinisa_esgoto_domicilios_rede`         | IES0004 | Esgoto (Atendimento)                 | %                         | 2023 |
| `sinisa_esgoto_domicilios_tratamento`   | IES0007 | Esgoto (Atendimento)                 | %                         | 2023 |
| `sinisa_esgoto_tratado_coletado`        | IES2004 | Esgoto (Estruturais e Operacionais)  | %                         | 2023 |
| `sinisa_residuos_coleta_populacao`      | IRS0001 | Resíduos, indicadores municipais     | %                         | 2024 |
| `sinisa_residuos_coleta_rural`          | IRS0003 | Resíduos, indicadores municipais     | %                         | 2024 |
| `sinisa_residuos_coleta_seletiva`       | IRS0005 | Resíduos, indicadores municipais     | %                         | 2024 |
| `sinisa_residuos_massa_per_capita`      | IRS1004 | Resíduos, indicadores municipais     | kg por pessoa por dia     | 2024 |
| `sinisa_residuos_disposicao_inadequada` | IRS3002 | Resíduos, indicadores municipais     | %                         | 2024 |

Todos no eixo **`saneamento`** (aba "Saneamento", migração `20261222120000_eixo_saneamento.sql`).
As fórmulas oficiais de água e esgoto ficam no campo `formula` (da aba "Nota metodológica").
Os números do Censo 2022 sobre água, esgoto e lixo por domicílio continuam na aba Contexto: são
outra fonte, com outro método (declaração dos moradores).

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
