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

## IPS Brasil — Índice de Progresso Social (não publicado)

> **Fora do ar até a confirmação da licença dos dados.** Os relatórios metodológicos são
> CC BY 4.0, mas o portal de dados não indica licença; a confirmação foi pedida por escrito ao
> IPS Brasil. Enquanto `IPS_PUBLICADO` (`src/lib/ips.ts`) for `false`, a ingestão recusa gravar
> esta fonte e o site não mostra nada dela. Ver "Publicar o IPS" em `docs/ingestao.md`.

| Campo         | Valor                                                                                              |
| ------------- | -------------------------------------------------------------------------------------------------- |
| Código        | `ips_brasil` (`pipeline/fontes/ips-brasil.ts` e `ips-brasil-itens.ts`)                             |
| Órgão         | Imazon, Amazônia 2030, Fundación Avina, Anattá e Social Progress Imperative                        |
| Endereço      | https://ipsbrasil.org.br/explore/data (exportação em CSV por edição) e página do município (farol) |
| Periodicidade | anual (uma edição por ano: 2024, 2025, 2026)                                                       |
| Territórios   | só Floriano (`2203909`)                                                                            |
| Período       | ano da edição (`2026-01-01` = IPS Brasil 2026); cada edição usa dados de anos anteriores           |
| Eixo          | `contexto`, com página própria (`/ips`); fica fora dos cartões da home                             |
| Licença       | em confirmação; cite a fonte e a edição                                                            |
| Execução      | manual, no computador: `npm run ingestao:ips` (bloqueado enquanto `IPS_PUBLICADO` for `false`)     |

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
