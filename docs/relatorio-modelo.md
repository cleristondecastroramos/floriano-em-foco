# Modelo de relatório do projeto de extensão

Modelo para o relatório periódico ou final do Floriano em Foco. Os trechos entre colchetes,
como **[preencher]**, devem ser completados pela equipe. As notas em _itálico_ dizem de onde
tirar cada informação; apague-as na versão final.

> Regra do projeto: nenhum número sem fonte. Ao citar um indicador, informe o período de
> referência e a fonte, como aparecem no site.

---

## 1. Identificação

| Campo                         | Informação                                                            |
| ----------------------------- | --------------------------------------------------------------------- |
| Título                        | Floriano em Foco: painéis abertos com dados públicos de Floriano (PI) |
| Instituição                   | Universidade Federal do Piauí (UFPI)                                  |
| Curso                         | CST em Gestão de Dados, Polo de Floriano                              |
| Coordenação                   | **[preencher]**                                                       |
| Equipe (discentes e docentes) | **[preencher]**                                                       |
| Período coberto               | **[dd/mm/aaaa a dd/mm/aaaa]**                                         |
| Endereço do site              | https://floriano-em-foco.vercel.app                                   |
| Código-fonte                  | https://github.com/cleristondecastroramos/floriano-em-foco            |

## 2. Apresentação e justificativa

**[preencher]**: por que o projeto existe e para quem.

_Sugestão: dados públicos de saúde, educação e assistência social existem, mas estão
espalhados em sistemas diferentes e em formatos difíceis para quem não é especialista. O projeto
reúne os números de Floriano num só lugar, em linguagem simples, com fonte e data._

## 3. Objetivos

- **Geral:** **[preencher]**
- **Específicos:** **[preencher]**

## 4. Público

**[preencher]**: conselhos municipais, gestores, escolas, associações e moradores com quem a
equipe teve contato no período.

## 5. Metodologia

_Resuma a partir de `docs/ingestao.md`, `docs/dicionario-de-dados.md` e `docs/qualidade.md`._

- **Fontes oficiais:** IBGE (estimativas de população), Ministério da Saúde (CNES), INEP
  (Sinopse do Censo Escolar) e MDS (MI Social). A lista atualizada, com licenças, está na
  página "Sobre os dados" (`/fontes`).
- **Coleta:** automática e semanal para IBGE e MDS; manual e mensal para o CNES; anual para o
  INEP. Cada carga é registrada no banco.
- **Princípios:** só dados abertos e agregados; nenhum número inventado ou estimado pelo
  projeto; valores sob sigilo marcados como "suprimido", nunca como zero.
- **Acessibilidade:** testes automáticos das regras WCAG 2.1 AA em todas as páginas, versão para
  celular e glossário em linguagem simples.
- **Ferramentas:** apenas gratuitas e de código aberto, com exceção da hospedagem (Vercel,
  plano gratuito) e do banco (Lovable Cloud).

## 6. Atividades realizadas

| Data        | Atividade                                    | Participantes   | Público alcançado |
| ----------- | -------------------------------------------- | --------------- | ----------------- |
| **[dd/mm]** | **[ex.: apresentação ao conselho de saúde]** | **[preencher]** | **[preencher]**   |

_Inclua oficinas, apresentações, reuniões com conselhos e escolas, divulgação. Fotos e listas
de presença vão em anexo, com autorização de uso de imagem._

## 7. Resultados

### 7.1 Produto

| Item                             | Situação no fim do período                            |
| -------------------------------- | ----------------------------------------------------- |
| Indicadores publicados           | **[n]** _(contar em `/situacao`)_                     |
| Fontes oficiais integradas       | **[n]** _(contar em `/fontes`)_                       |
| Eixos cobertos                   | saúde, educação, assistência social e contexto        |
| Última atualização de cada fonte | _copiar a tabela de `/situacao` na data do relatório_ |
| Recursos de acesso               | gráficos, tabelas, download em CSV e glossário        |

### 7.2 Uso do site

_Tirar do painel do GoatCounter (`https://cleriston.goatcounter.com`), escolhendo o período do
relatório. O GoatCounter não identifica pessoas: os números são de páginas vistas._

| Medida                          | Valor       |
| ------------------------------- | ----------- |
| Páginas vistas no período       | **[n]**     |
| Páginas mais vistas             | **[lista]** |
| Origem das visitas (referência) | **[lista]** |

### 7.3 Exemplos de uso dos dados

**[preencher]**: situações em que o painel foi usado (uma reunião de conselho, um trabalho
escolar, uma matéria). Cite o indicador, o período e a fonte, como aparecem no site.

## 8. Dificuldades e como foram tratadas

_Algumas registradas no desenvolvimento (ver `docs/ingestao.md`):_

- Servidores do CNES e do INEP não respondem aos servidores do GitHub, que ficam fora do Brasil;
  por isso essas fontes são atualizadas manualmente.
- O serviço MI Social, do MDS, não publica documentação dos campos; só campos de nome
  inequívoco são usados, e isso consta nas limitações de cada indicador.
- Ideb e taxas de rendimento escolar ainda não foram integrados (arquivos não localizados nas
  páginas oficiais).
- **[preencher com as dificuldades do período]**

## 9. Avaliação

**[preencher]**: retorno do público, o que funcionou, o que mudar.

## 10. Próximos passos

**[preencher]**. _Candidatos: anos anteriores do INEP (2019 a 2024), Ideb e taxas de rendimento,
novos indicadores pedidos pelos conselhos, oficinas de leitura de dados._

## 11. Referências

- Fontes de dados: listar como aparecem em `/fontes`, com endereço e data de acesso.
- Repositório do projeto: https://github.com/cleristondecastroramos/floriano-em-foco

## Anexos

- **[lista de presença, fotos com autorização, materiais de oficina]**
