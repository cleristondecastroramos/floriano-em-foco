# Modelo de dados

Definido em `supabase/migrations/20261217120000_modelo_de_dados.sql` e
`supabase/migrations/20261217120100_funcoes_de_ingestao.sql`, com as mudanças das migrações
seguintes (`20261218120000_granularidade_bienal`, `20261219120000_territorios_intramunicipais`).

```
fontes 1───n indicadores 1───n valores n───1 territorios
   │                               │
   └──────1───n cargas 1───────────┘ (carga que alterou o valor por último)
```

## Tabelas

| Tabela        | Conteúdo                                                                                                              | Chave                                    |
| ------------- | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `fontes`      | Órgão, URL, licença e periodicidade de cada fonte. `exemplo = true` só para dados fictícios.                          | `codigo` (ex.: `cnes`)                   |
| `territorios` | Floriano, Piauí e Brasil (`2203909`, `22`, `1`), bairros e áreas urbana/rural, com `pai_codigo` e `ano_malha`.        | `codigo` IBGE                            |
| `indicadores` | Eixo, nome, descrição, unidade, fórmula, "como ler", limitações, granularidade e o menor nível territorial publicado. | `codigo` (ex.: `saude_estabelecimentos`) |
| `valores`     | Um número por indicador, território e período, com a situação (`ok`, `suprimido`, `indisponivel`).                    | indicador + território + período         |
| `cargas`      | Auditoria de cada execução da ingestão: início, fim, status, linhas e erros.                                          | `id`                                     |

No esquema `interno`, que não é exposto pela API, ficam `migracoes` (controle de migrações) e
`tokens_ingestao` (hashes dos tokens do pipeline).

## Decisões

- **Códigos legíveis como chave** em fontes, indicadores e territórios, no lugar de UUIDs.
  Assim o upsert do pipeline é idempotente sem consulta prévia, e os códigos servem também
  no dicionário de dados e nos CSVs.
- **O período é uma data** (primeiro dia do ano ou do mês) e o indicador informa a
  granularidade (`anual`, `bienal` ou `mensal`; a bienal, do Ideb, desde
  `20261218120000_granularidade_bienal`). Isso ordena e filtra por período sem converter texto.
- **Suprimido nunca vira zero.** Uma restrição no banco exige `valor` nulo sempre que a
  situação não é `ok`, e `valor` preenchido quando é `ok`. O front mostra "Suprimido" ou
  "Indisponível".
- **Comparações Floriano × Piauí × Brasil** usam a mesma tabela `valores`, mudando só o
  território. O campo `indicadores.nivel_territorial` registra quando a fonte só publica em
  escala estadual ou nacional.
- **Territórios dentro do município** (`20261219120000_territorios_intramunicipais`):
  níveis `distrito`, `bairro`, `setor_censitario` e `situacao`. Bairros usam o código do IBGE
  (`2203909001`); a área urbana e a rural, que não têm código numérico, usam `2203909_urbana`
  e `2203909_rural`. `pai_codigo` liga o território ao que o contém (bairro → município) e
  `ano_malha` diz de que malha do IBGE ele vem. **Toda consulta de cartão ou série filtra
  pelo código do território** (o site usa sempre `2203909`), porque `v_indicadores_recentes`
  traz uma linha por território; um teste com PGlite garante que valores por bairro não
  aparecem nos cartões do município.
- **Hierarquia de indicadores** (`indicadores.pai_codigo`), para índices compostos como o
  IPS (índice → dimensão → componente → indicador).
- **Geometria fora do banco.** Os limites do mapa são arquivos estáticos em `public/geo`
  (ver `CLAUDE.md`); o banco guarda só códigos e nomes.
- **Duas datas diferentes.** `valores.atualizado_em` só muda quando o número muda. A última
  verificação de cada fonte é o fim da carga mais recente, exibido em `v_status_fontes`.
- **A tabela do protótipo é apagada.** As 6 linhas fictícias foram reproduzidas, marcadas
  como exemplo, em `supabase/seed/exemplo.sql`.

## Segurança

- RLS ligado em todas as tabelas. Os papéis `anon` e `authenticated` têm apenas `SELECT` em
  `fontes`, `territorios`, `indicadores`, `valores` e nas views. Em `cargas` eles leem só as
  colunas de status, sem a coluna `erros`.
- Os privilégios padrão que o Supabase concede ao `anon` em objetos novos são revogados
  explicitamente. Os testes simulam esses privilégios padrão para garantir isso.
- As views usam `security_invoker`, então respeitam as permissões de quem consulta.
- **Escrita** só pelas funções `public.ingestao_carregar` e `public.ingestao_registrar_falha`:
  - são `security definer` com `search_path` vazio;
  - aceitam apenas um token cujo hash SHA-256 está ativo em `interno.tokens_ingestao`;
  - o token tem 256 bits aleatórios, o que torna tentativa e erro inviável;
  - um lote só pode alterar indicadores e valores da própria fonte;
  - fontes de exemplo não recebem cargas;
  - cada chamada aceita no máximo 50.000 valores.
- O lote roda numa transação: se algo falhar, nada é gravado. O pipeline então chama
  `ingestao_registrar_falha` para deixar a falha registrada.

## Views para o front

| View                     | Uso                                                                       |
| ------------------------ | ------------------------------------------------------------------------- |
| `v_indicadores_recentes` | Valor mais recente por indicador e território (cards de resumo).          |
| `v_valores`              | Série histórica completa, com metadados (gráficos, tabela e CSV).         |
| `v_status_fontes`        | Data da última carga bem-sucedida e status da última tentativa por fonte. |
