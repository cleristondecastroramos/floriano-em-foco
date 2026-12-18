# Plano: comparação de Floriano com outros territórios

Este documento propõe o plano antes de qualquer código. Nada aqui foi implementado nem aplicado no banco. Cada etapa depende da aprovação do mantenedor, e a lista de municípios da etapa 2 também.

Levantamento feito em 18/12/2026, com leitura pública do banco de produção e consultas às APIs oficiais do IBGE.

## Regras gerais

1. **Só fontes nacionais padronizadas.** O valor do Piauí, do Brasil ou de outro município vem da mesma fonte, da mesma tabela e com a mesma definição usada para Floriano.
2. **Só números normalizados**: taxa, percentual, média ou valor por habitante. Contagens absolutas (escolas, famílias, cabeças de gado) não entram, porque comparam só o tamanho dos lugares.
3. **Agregado oficial em primeiro lugar.** Para o Piauí e o Brasil, usa-se o valor que a fonte publica para a UF e o país. A soma dos municípios só é aceita quando a medida é uma contagem exata e aditiva, como os acessos da Anatel, os votos do TSE e os focos do INPE, e quando o arquivo oficial cobre todos os municípios. Taxas e índices nunca são recalculados por soma.
4. **Indicadores normalizados pelo painel** ("por 10 mil habitantes", "% da área") viram indicadores novos, com código, fórmula e fonte do denominador. O cálculo é feito no pipeline, para que o valor e a fórmula também saiam no CSV.
5. **IPS Brasil fora.** O IPS continua com o grupo de comparação próprio dele (os 50 municípios da mesma faixa de PIB per capita), sem misturar com esta comparação.
6. **"Sem dado" e "suprimido" por extenso**, também nos outros territórios.
7. **Toda fonte é conferida na documentação oficial antes do código** (regra 5 do projeto). Na tabela abaixo, "confirmado" quer dizer conferido nos metadados ou no arquivo oficial; "a confirmar" quer dizer que ainda falta essa conferência, e a fonte só entra depois dela.

## Etapa 1: Piauí e Brasil

### Indicadores que entram (45 a 58)

| Grupo                     | Indicadores                                                                                                                                                                                      | Disponibilidade para PI e Brasil                                                                                                                                                                                  |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Censo 2022 (IBGE)         | taxa de alfabetização de 15 anos ou mais; água pela rede geral; esgoto por rede ou fossa séptica; lixo coletado; índice de envelhecimento; razão de sexo; idade mediana; moradores por domicílio | **Confirmado**: as tabelas 10091, 10097, 10099, 10103 e 9922 do SIDRA têm os níveis N1 (Brasil) e N3 (UF) nos metadados                                                                                           |
| Censo 2022 (IBGE)         | rendimento médio e mediano do responsável pelo domicílio                                                                                                                                         | **A confirmar**: hoje vêm dos agregados por município; falta achar a tabela oficial com UF e Brasil                                                                                                               |
| Ideb (INEP)               | anos iniciais, anos finais e ensino médio, rede pública                                                                                                                                          | **A confirmar**: falta conferir o arquivo de resultados do Brasil e das UFs, com a mesma rede                                                                                                                     |
| Rendimento escolar (INEP) | aprovação e abandono nas três etapas (6)                                                                                                                                                         | **A confirmar**: falta o arquivo do Brasil e das UFs, com a mesma localização e dependência (Total e Total)                                                                                                       |
| PIB dos Municípios (IBGE) | participação da agropecuária, da indústria, dos serviços e da administração pública no valor adicionado (4)                                                                                      | **Confirmado**: a tabela 5938 tem N1 e N3                                                                                                                                                                         |
| PIB dos Municípios (IBGE) | **PIB por habitante** (novo)                                                                                                                                                                     | Tabela 5938 (N1 e N3, confirmado) dividida pela população estimada do mesmo ano (tabela 6579, N1, N3 e N6, confirmado). Falta conferir se o IBGE publica o PIB per capita pronto; se publicar, usamos o publicado |
| Cempre (IBGE)             | salário médio mensal, em salários mínimos                                                                                                                                                        | **Confirmado**: a tabela 9509 tem N1 e N3                                                                                                                                                                         |
| Cempre (IBGE)             | **pessoal ocupado por 100 habitantes** (novo)                                                                                                                                                    | Tabela 9509 dividida pela população estimada (as duas confirmadas)                                                                                                                                                |
| MI Social (MDS)           | **pessoas no Cadastro Único, em % da população** (novo); **famílias no Bolsa Família por mil habitantes** (novo)                                                                                 | **A confirmar**: falta saber se o serviço publica UF e Brasil. Se não publicar, a soma dos municípios é aceitável só se o serviço trouxer todos os municípios do mês                                              |
| Anatel                    | banda larga por fibra (%); banda larga acima de 12 Mbps (%); linhas 5G (%); **acessos de banda larga por 100 habitantes** (novo); **linhas de celular por 100 habitantes** (novo)                | **Confirmado**: o arquivo oficial traz todos os municípios, e os acessos são contagens aditivas. Os totais nacionais já são lidos hoje                                                                            |
| TSE                       | abstenção no 1º turno (%)                                                                                                                                                                        | **Confirmado**: um arquivo por UF. A abstenção do Brasil soma os 27 arquivos (contagens de eleitores)                                                                                                             |
| INPE Queimadas            | **focos por mil km²** (novo)                                                                                                                                                                     | **Confirmado**: há arquivo do Piauí e arquivo do Brasil. A área territorial do IBGE ainda **a confirmar** (arquivo oficial de áreas de 2022)                                                                      |
| MapBiomas, Coleção 11     | as 9 classes de cobertura e a perda de vegetação nativa, **em % da área do território** (novos)                                                                                                  | **A confirmar**: falta a tabela estadual e nacional da mesma coleção na página de estatísticas. A área vem da própria tabela (soma das classes), como em Floriano                                                 |
| SINISA                    | os 13 indicadores de água, esgoto e resíduos                                                                                                                                                     | **A confirmar**: só entram se o SINISA publicar o agregado oficial por UF e Brasil, porque são razões e não se somam                                                                                              |

### Indicadores que não entram e por quê

| Indicadores                                            | Motivo                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gastos e mínimos legais (Tesouro, SIOPE)               | A conta de Floriano é da prefeitura. A do Piauí seria do governo estadual, que tem outras responsabilidades e outros mínimos legais (12% em saúde para o estado, 15% para o município). Somar as prefeituras do estado não é um dado publicado. **Entram na etapa 2**, entre municípios |
| Estabelecimentos do CNES (UBS, hospitais, CAPS)        | Para o Brasil, seriam centenas de milhares de registros paginados de 20 em 20. Além disso, hospitais e CAPS por habitante dependem do papel regional da cidade. **Entram na etapa 2** (UBS e estabelecimentos por 10 mil habitantes)                                                    |
| Matrículas e escolas (Sinopse do INEP)                 | São contagens. Normalizar exigiria a população por idade escolar de cada ano, que o painel não tem                                                                                                                                                                                      |
| CRAS e CREAS                                           | O número esperado depende do porte do município (norma do SUAS), e não da população de forma linear                                                                                                                                                                                     |
| Produção agrícola, valor da produção animal e rebanhos | São contagens ligadas ao tamanho do território. Uma comparação por área pediria uma decisão de método à parte                                                                                                                                                                           |
| Eleitores aptos, população, domicílios e PIB em reais  | Contagens absolutas. Servem de contexto ou de denominador, não de comparação                                                                                                                                                                                                            |
| Despesas em reais                                      | Contagens absolutas. Entram na etapa 2 como valor por habitante                                                                                                                                                                                                                         |
| IPS Brasil (todos os itens)                            | Grupo de comparação próprio do IPS, sem misturar (regra 5)                                                                                                                                                                                                                              |

## Etapa 2: municípios de referência

### Critério e proposta

O critério é o porte: população do **Censo 2022** (SIDRA, tabela 4709, consultada em 18/12/2026). Floriano tem **62.036** habitantes e é o 5º município do Piauí.

| Município   | Código IBGE | População (2022) | Diferença para Floriano | Observação                           |
| ----------- | ----------- | ---------------: | ----------------------: | ------------------------------------ |
| Picos       | 2208007     |           83.090 |                    +34% |                                      |
| Piripiri    | 2208403     |           65.538 |                     +6% |                                      |
| Barras      | 2201200     |           47.938 |                    −23% |                                      |
| Altos       | 2200400     |           47.453 |                    −24% | Faz parte da RIDE da Grande Teresina |
| União       | 2211100     |           46.119 |                    −26% | Faz parte da RIDE da Grande Teresina |
| Campo Maior | 2202208     |           45.793 |                    −26% |                                      |

A RIDE da Grande Teresina é a Região Integrada de Desenvolvimento definida no Decreto 10.129/2019.

Parnaíba (162.159 habitantes) fica de fora por ter mais que o dobro da população de Floriano.

**Proposta: Picos, Piripiri, Barras e Campo Maior.** Altos e União têm porte parecido, mas estão na região metropolitana de Teresina. A economia e os serviços deles dependem da capital, o que não acontece com Floriano. Entram se o mantenedor preferir seis municípios.

Fora do critério de porte, conforme pedido:

| Município            | Código IBGE | População (2022) | Motivo                                 |
| -------------------- | ----------- | ---------------: | -------------------------------------- |
| Teresina (PI)        | 2211001     |          866.300 | Capital                                |
| Barão de Grajaú (MA) | 2101509     |           18.984 | Vizinho, do outro lado do rio Parnaíba |

Barão de Grajaú fica no Maranhão: as fontes estaduais desse lado seriam as do MA. Isso só importa para o TSE, que tem um arquivo por UF, e para o SIOPE, que é consultado por UF.

Quem quiser um critério além da população pode usar a hierarquia urbana do IBGE (REGIC 2018). Ela ainda não foi conferida para este plano.

### Indicadores

Entram todos os da etapa 1 e mais estes:

- participação de saúde, educação e assistência no gasto total, e mínimo legal da saúde (Tesouro);
- MDE e Fundeb aplicado em remuneração (SIOPE);
- **despesa por habitante** em saúde, educação, assistência e total (novos);
- **UBS e estabelecimentos ativos por 10 mil habitantes** (novos, CNES).

## Impacto no banco

|                                                                                           |          Linhas em `valores` |
| ----------------------------------------------------------------------------------------- | ---------------------------: |
| Hoje (todas as fontes)                                                                    |                        2.462 |
| Etapa 1: PI e Brasil, cerca de 1.130 linhas por território                                |             + cerca de 2.290 |
| Etapa 1: indicadores normalizados também para Floriano                                    |               + cerca de 910 |
| Etapa 2: cerca de 1.260 linhas por município × 6 (4 de porte, Teresina e Barão de Grajaú) |             + cerca de 7.570 |
| Etapa 2: com Altos e União (× 8)                                                          |            + cerca de 10.090 |
| **Total depois das duas etapas**                                                          | **cerca de 13 mil a 16 mil** |

Contas feitas com o número real de períodos de cada indicador em Floriano. As séries mensais do MDS são as maiores (171 e 259 meses).

- **Tamanho.** Uma linha de `valores` com os índices ocupa algumas centenas de bytes. O total estimado fica abaixo de 10 MB, muito longe do limite do plano gratuito do Lovable Cloud. Para medir a base atual, a consulta está mais abaixo.
- **Tempo de carga.** Na maioria das fontes, o arquivo lido já traz o Brasil inteiro (INEP, Anatel, MapBiomas, INPE): os outros territórios só mudam o filtro, sem download a mais.
  - O SIDRA aceita vários territórios na mesma consulta.
  - O MI Social faz uma consulta por território, segundos cada.
  - O Siconfi faz uma consulta por ente e ano: cerca de 80 a mais, um a dois minutos com a pausa de cortesia.
  - O CNES pagina de 20 em 20: Teresina sozinha pede algumas centenas de páginas, o que deve dar alguns minutos (estimativa ainda não medida).
- **Atualização.** Nada muda na rotina. Cada fonte carrega os territórios de comparação na mesma execução e no mesmo calendário de hoje: CI semanal ou mensal, ou carga manual no computador. A carga continua idempotente (upsert), com registro em `cargas`.

## Territórios no modelo existente

**Nenhuma migração é necessária.**

- `territorios` já tem os níveis `estado` e `pais`, e o Piauí (`22`) e o Brasil (`1`) estão cadastrados desde a primeira migração. A `populacao_estimada` já traz valores dos dois.
- Municípios novos entram com nível `municipio`, código de 7 dígitos e UF. A função `carregar_lote` já aceita a lista `territorios` no lote (upsert pelo código). O código IBGE de cada município é conferido na API de localidades.
- As views têm uma linha por território. Os cartões, as séries e a home **sempre filtram por Floriano** (`CODIGO_IBGE_FLORIANO`), então os valores novos não aparecem onde não devem. A página do indicador e a de comparação passam a pedir também os territórios de comparação, de forma explícita.
- O **grupo de comparação** (quais territórios e em que ordem) fica no código, numa lista compartilhada com o pipeline (`src/lib/comparacao.ts`), como já se faz com o MapBiomas e o IPS. Trocar um município é uma mudança revisada em PR, e o motivo de cada escolha fica documentado ao lado.
- A lista de indicadores comparáveis também fica nesse arquivo, junto com o motivo de cada um que não é comparável. A página do indicador mostra esse motivo por extenso.

Se o mantenedor preferir o grupo no banco, a alternativa é uma tabela própria (SQL abaixo). Ela só faz sentido se a lista for mudar sem novo deploy.

### SQL para conferência (não aplicar ainda)

Tamanho atual, para servir de base. É só leitura e pode ser rodada no editor SQL:

```sql
select pg_size_pretty(pg_total_relation_size('public.valores')) as valores,
       pg_size_pretty(pg_database_size(current_database())) as banco,
       (select count(*) from public.valores) as linhas;
```

Territórios que a carga criaria. **Não é preciso rodar**, porque o pipeline faz isso pelo lote. Fica aqui para revisão (lista da etapa 2 ainda sujeita à aprovação):

```sql
insert into public.territorios (codigo, nome, nivel, uf) values
  ('2208007', 'Picos', 'municipio', 'PI'),
  ('2208403', 'Piripiri', 'municipio', 'PI'),
  ('2201200', 'Barras', 'municipio', 'PI'),
  ('2202208', 'Campo Maior', 'municipio', 'PI'),
  ('2211001', 'Teresina', 'municipio', 'PI'),
  ('2101509', 'Barão de Grajaú', 'municipio', 'MA')
on conflict (codigo) do nothing;
```

Alternativa, **só se o grupo for para o banco** (migração nova, testada no PGlite antes):

```sql
create table public.grupo_comparacao (
  territorio_codigo text primary key references public.territorios (codigo),
  motivo text not null,
  ordem smallint not null default 0
);
alter table public.grupo_comparacao enable row level security;
create policy "leitura pública" on public.grupo_comparacao for select using (true);
```

## Como aparece no painel

- **Página do indicador.** A seção "Comparação" ganha uma tabela com o valor mais recente de Floriano, do Piauí, do Brasil e de cada município do grupo, com período e fonte. O gráfico mostra no máximo quatro linhas: Floriano, Piauí, Brasil e um município escolhido, com rótulo direto em cada uma.
- **Indicador não comparável.** O motivo aparece escrito, tirado da tabela acima.
- **Períodos diferentes.** Se a fonte ainda não publicou o mesmo ano para todos, cada valor mostra o próprio período, e o título não afirma que Floriano está "acima" ou "abaixo". Frase de comparação só entra com uma regra testada em `titulos.ts`.
- **Download.** O CSV ganha a coluna `territorio` para os outros lugares.

## Ordem proposta

1. Aprovação deste plano e da lista de municípios.
2. Conferência das fontes marcadas "a confirmar". O que não for confirmado sai da etapa, e a decisão fica registrada aqui.
3. Etapa 1 numa branch própria. Antes da carga em produção, os números esperados vão para aprovação.
4. Etapa 2 numa branch própria, depois da etapa 1 publicada.
