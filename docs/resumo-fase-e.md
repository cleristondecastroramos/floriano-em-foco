# Resumo da Fase E: novos eixos e fontes

Resumo para aprovação do encerramento da Fase E, nas seções do `docs/relatorio-modelo.md` que se
aplicam a uma fase de desenvolvimento. Números conferidos no site em produção, na página
`/situacao`, em 18/12/2026.

## 1. Identificação

| Campo         | Informação                                                                            |
| ------------- | ------------------------------------------------------------------------------------- |
| Fase          | E: finanças, economia, saneamento, meio ambiente, conectividade, participação e SIOPE |
| Período       | 17/12/2026 a 18/12/2026                                                               |
| Pull requests | #15 a #21, todos com merge no `main`                                                  |
| Endereço      | https://floriano-em-foco.vercel.app                                                   |
| Código-fonte  | https://github.com/cleristondecastroramos/floriano-em-foco                            |

## 5. Metodologia (o que mudou)

- **Dez fontes oficiais novas** (o IBGE entra com quatro pesquisas), todas abertas e agregadas, com endereços e códigos conferidos na
  documentação oficial antes do código e uma fixture real em cada teste (`docs/ingestao.md`):

  | PR  | Fonte                                    | Eixo                                   | Licença                          |
  | --- | ---------------------------------------- | -------------------------------------- | -------------------------------- |
  | #15 | Tesouro Nacional, Siconfi                | saúde, educação, assistência, contexto | dados abertos do governo federal |
  | #16 | IBGE: PIB, CEMPRE, PAM e PPM (SIDRA)     | economia e trabalho (novo)             | dados abertos do IBGE            |
  | #17 | Ministério das Cidades, SINISA           | saneamento (novo)                      | dados abertos do governo federal |
  | #18 | INPE, Programa Queimadas                 | meio ambiente (novo)                   | dados abertos do INPE            |
  | #19 | Anatel, acessos de banda larga e celular | conectividade (novo)                   | dados abertos da Anatel          |
  | #20 | TSE, detalhe da apuração                 | participação (novo)                    | CC BY                            |
  | #21 | FNDE, SIOPE                              | educação                               | ODbL                             |

- **Coleta:** semanal e automática no GitHub Actions para Siconfi, IBGE, INPE, Anatel, TSE e
  SIOPE. Manual e anual para o SINISA. Cada carga fica registrada no banco e aparece em `/situacao`.
- **Mínimos legais da educação:** os do SIOPE (desde 2008) substituíram os do Siconfi, para não
  haver dois números diferentes do mesmo mínimo. O mínimo da saúde segue no Siconfi: o SIOPS não
  tem API documentada e foi adiado.
- **Banco:** seis migrações, todas aplicadas no Lovable Cloud: cinco criam os eixos novos e uma
  remove os mínimos de educação do Siconfi.
- **Site:** cinco abas novas na página inicial; termos novos no glossário; rotina e prazo de cada
  fonte em `/situacao`; dicionário de dados atualizado.

## 7. Resultados

### 7.1 Produto (18/12/2026)

| Item                       | Antes da Fase E | Depois da Fase E |
| -------------------------- | --------------- | ---------------- |
| Eixos                      | 4               | 9                |
| Fontes oficiais integradas | 7               | 17               |
| Indicadores publicados     | 37              | 84               |

Indicadores por eixo, depois da fase:

| Eixo                  | Indicadores |
| --------------------- | ----------: |
| Saúde                 |           8 |
| Educação              |          19 |
| Assistência social    |           7 |
| Economia e trabalho   |          16 |
| Saneamento            |          13 |
| Meio ambiente         |           1 |
| Conectividade         |           5 |
| Participação          |           2 |
| Contexto do município |          13 |

Todas as 17 fontes estavam "Em dia" em `/situacao`, em 18/12/2026. Com o IPS Brasil (Fase D), publicado no mesmo dia, `/situacao` passou a listar 18 fontes; os indicadores do IPS ficam na página própria e não entram na contagem de 84.

## Como testar

1. Página inicial: as abas Economia e trabalho, Saneamento, Meio ambiente, Conectividade e
   Participação abrem com cartões, fonte, período e data de atualização.
2. Educação: os cartões "Receita de impostos aplicada em educação (mínimo de 25%)" e "Fundeb
   usado na remuneração dos profissionais da educação" mostram 2025 e a série desde 2008. Os
   endereços antigos redirecionam (301) para os novos: ver "Endereços que mudaram".
3. `/situacao`: as 17 fontes com rotina e situação "Em dia".
4. No computador: `npm test`, `npm run test:e2e` e `npm run ingestao -- --seco` (sem gravar). No
   PR #21 foram 210 testes de unidade e 70 de navegador, com 2 ignorados.

## 8. Dificuldades e como foram tratadas

- **SIOPS (saúde):** a API não tem documentação pública, e a raspagem do TabNet foi descartada.
  O mínimo da saúde continua vindo do Siconfi. A API será conferida de tempos em tempos.
- **SIOPE:** muitos indicadores aparecem como 0 onde zero não faz sentido. Por isso só os dois
  mínimos legais (1.1 e 1.2) são usados, com conferência do nome de cada indicador.
- **FNDE:** a primeira carga no GitHub Actions falhou por tempo de conexão esgotado; a segunda
  funcionou. Se repetir, aumenta-se o tempo de espera só dessa fonte.
- **Anatel e TSE:** os arquivos nacionais são grandes, e o código lê só a parte necessária de
  cada ZIP, por requisições parciais. Assim a carga semanal fica leve.
- **TSE:** Floriano teve duas zonas eleitorais em alguns anos, e os números das zonas são somados.

## Endereços que mudaram

Só dois endereços públicos mudaram na Fase E, ambos com redirecionamento permanente (301) para o
equivalente (`src/lib/caminhos-antigos.ts`):

| Endereço antigo                           | Novo endereço                           | Motivo                                   |
| ----------------------------------------- | --------------------------------------- | ---------------------------------------- |
| `/indicadores/tesouro_minimo_educacao`    | `/indicadores/siope_mde`                | mínimo da educação passou a vir do SIOPE |
| `/indicadores/tesouro_fundeb_remuneracao` | `/indicadores/siope_fundeb_remuneracao` | mínimo do Fundeb passou a vir do SIOPE   |

Nenhuma página mudou de endereço. Os seis indicadores de exemplo da Fase 2
(`/indicadores/exemplo_*`) foram removidos antes, sem equivalente, e continuam respondendo 404.

## IPS Brasil (Fase D, publicado junto com o fim da Fase E)

- **Publicação:** o PR #22 (código e migração, desligado) entrou em 18/12/2026, às 17h03 (horário
  de Brasília). O mantenedor aplicou a migração `20261227120000_farol_de_desempenho` no Lovable
  Cloud. A carga 23 (`npm run ingestao:ips`, no computador) gravou os dados, e o PR #23, que liga a
  publicação, entrou em 18/12/2026, às 17h13. Todos esses passos estão feitos.
- **Licença:** autorização do IPS Brasil comunicada pelo mantenedor em 18/12/2026, com a condição
  de citar a fonte e a edição e trazer link para o IPS Brasil. **Não há resposta escrita
  arquivada no repositório.** Se houver e-mail ou documento, ele deve ser citado em
  `docs/dicionario-de-dados.md` (seção do IPS), com data e remetente.
- **O que está publicado:** 215 valores de 75 itens, nas edições 2024, 2025 e 2026: índice geral,
  3 dimensões, 12 componentes e os indicadores de cada edição, com o farol de desempenho. São 210
  valores com número e 5 marcados como indisponíveis (unidade não confirmada). Aparecem em `/ips`,
  nas páginas `/indicadores/ips_*`, no glossário, na metodologia e no sitemap. Não entram nos
  cartões da página inicial.
- **Como desligar rápido:** trocar `IPS_PUBLICADO` para `false` em `src/lib/ips.ts` e publicar
  (merge no `main`, deploy automático em poucos minutos). Isso esconde todas as páginas e
  referências do IPS e bloqueia novas cargas. Os dados continuam no banco, sem aparecer. Apagar do
  banco exigiria uma migração própria, que deve ser apresentada antes.

## 10. O que falta (próximos passos)

- **IPS Brasil:** nada pendente na publicação. Falta só arquivar a autorização por escrito, se
  existir. A cada edição nova, seguir "Edição nova" em `docs/ingestao.md`.
- **MapBiomas:** conferir a licença e aprovar o escopo antes do código. Primeiro cobertura do solo
  e perda de vegetação nativa; área queimada fica para depois.
- **SIOPS:** aguardar a API.
- **Adiados até liberação:** segurança pública, RAIS/CAGED e rio Parnaíba. Cada um volta com
  a verificação das fontes.
- **Relatório de extensão:** as seções 1 (equipe), 2 a 4, 6, 7.2, 7.3 e 9 do modelo dependem da
  equipe e do GoatCounter.

## 11. Referências

As fontes, com endereço e licença, estão em `/fontes` ("Sobre os dados") e em
`docs/dicionario-de-dados.md`.
