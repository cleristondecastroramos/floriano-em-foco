# Pipeline de ingestão

Baixa dados de fontes oficiais, transforma em lotes e grava no banco pela função
`public.ingestao_carregar`. Guia completo em `docs/ingestao.md`; indicadores em
`docs/dicionario-de-dados.md`.

```
lote.ts       formato e validação (zod) do lote enviado ao banco
cliente.ts    chamadas às funções de ingestão (chave pública + token)
executar.ts   linha de comando: roda as fontes, registra falhas
gerar-token-local.ts  cria o token de execução local e grava em .env
certificados/ intermediárias TLS que alguns servidores não enviam
fontes/       um módulo por fonte (extrair, transformar)
test/         testes e respostas reais gravadas (fixtures/)
```

```bash
npm run ingestao -- --seco      # todas as fontes, sem gravar
npm run ingestao:token-local     # uma vez: cria o token local em .env
npm run ingestao:local           # grava CNES e INEP (bloqueados no GitHub)
```
