# Pipeline de ingestão

Baixa dados de fontes oficiais, transforma em lotes e grava no banco pela função
`public.ingestao_carregar`. Guia completo em `docs/ingestao.md`; indicadores em
`docs/dicionario-de-dados.md`.

```
lote.ts       formato e validação (zod) do lote enviado ao banco
cliente.ts    chamadas às funções de ingestão (chave pública + token)
executar.ts   linha de comando: roda as fontes, registra falhas
fontes/       um módulo por fonte (extrair, transformar)
test/         testes e respostas reais gravadas (fixtures/)
```

```bash
npm run ingestao -- --seco
```
