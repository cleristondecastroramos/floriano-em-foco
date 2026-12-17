# Qualidade, desempenho e segurança

## Testes

| Tipo                   | Comando            | O que cobre                                                        |
| ---------------------- | ------------------ | ------------------------------------------------------------------ |
| Unidade e banco        | `npm test`         | funções puras, componentes, migrações (PGlite) e pipeline          |
| Navegador (Playwright) | `npm run test:e2e` | navegação, gráfico, tabela, CSV, 404, cabeçalhos, SEO e WCAG (axe) |

Os testes de navegador rodam contra o **build de produção** (`.output/server`), em desktop e
celular (Pixel 7), lendo o banco real com a chave pública do `.env`. Na primeira vez, instale o
navegador: `npx playwright install chromium`. No CI, o job "Testes de navegador" usa os segredos
`SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` do repositório.

A acessibilidade é conferida com o [axe-core](https://github.com/dequelabs/axe-core) nas regras
WCAG 2.0/2.1 A e AA. O axe não substitui a revisão manual: confira também a navegação só por
teclado e com leitor de tela (NVDA no Windows, TalkBack no Android) quando mudar a interface.

## Lighthouse

Meça contra o site publicado (o Vercel comprime as respostas; o servidor local não, e a nota
local sai mais baixa):

```bash
npx lighthouse https://floriano-em-foco.vercel.app/ --view
```

Resultado em 17/12/2026 (celular, produção, código da Fase 4): desempenho 88 a 98,
acessibilidade 100, boas práticas 100, SEO 100. Na Fase 5 o zod saiu do pacote do navegador
(de 133 KB para 111 KB comprimidos). Meta: 90 ou mais em todas as categorias.

## Cabeçalhos de segurança

Definidos em `src/lib/seguranca.ts` e aplicados em `src/server.ts` a toda resposta do servidor.
Não ficam no `vercel.json` porque o Nitro publica pela Build Output API do Vercel, que não lê
cabeçalhos desse arquivo. O HSTS é enviado pelo próprio Vercel.

| Cabeçalho                    | Valor e motivo                                                       |
| ---------------------------- | -------------------------------------------------------------------- |
| `Content-Security-Policy`    | só recursos da própria origem; sem frames, plugins nem envio externo |
| `X-Content-Type-Options`     | `nosniff`                                                            |
| `X-Frame-Options`            | `DENY` (também `frame-ancestors 'none'` no CSP)                      |
| `Referrer-Policy`            | `strict-origin-when-cross-origin`                                    |
| `Permissions-Policy`         | câmera, microfone, localização, pagamento e USB desligados           |
| `Cross-Origin-Opener-Policy` | `same-origin`                                                        |

O CSP aceita `'unsafe-inline'` em scripts porque o SSR do TanStack Start embute os dados da
página em `<script>` inline. Ao incluir qualquer serviço externo, acrescente o domínio no CSP e
teste com `npm run test:e2e` (o teste falha se o console mostrar erros).

## SEO e compartilhamento

- Cada página define título, descrição, link canônico e Open Graph com `metaDaPagina()`
  (`src/lib/site.ts`). O endereço público fica em `URL_DO_SITE`; troque-o se o domínio mudar.
- `/sitemap.xml` é gerado pelo servidor, com as páginas fixas e uma página por indicador.
- `public/robots.txt` libera tudo e aponta para o sitemap.
- A imagem de compartilhamento (`public/compartilhar.png`, 1200 × 630) é gerada a partir de
  `scripts/imagem-compartilhar.html` com `node scripts/gerar-imagem-compartilhar.ts`.

## Medição de acessos (GoatCounter)

O site conta páginas vistas com o [GoatCounter](https://www.goatcounter.com), de código aberto,
sem cookies e sem dados pessoais (escolha do mantenedor em 17/12/2026).

- O código do site fica em `CODIGO_GOATCOUNTER` (`src/lib/acessos.ts`). Vazio, a medição fica
  desligada e o CSP não libera nenhum domínio externo.
- Só conta no endereço público (`URL_DO_SITE`): nem localhost nem previews do Vercel.
- O `count.js` é carregado com `no_onload` e cada troca de página chama `goatcounter.count()`
  com o caminho (sem parâmetros de busca), como na documentação para SPAs.
- O CSP passa a aceitar `https://gc.zgo.at` (script) e `https://<código>.goatcounter.com/count`
  (envio), conforme `goatcounter.com/help/csp`.
- A página "Sobre os dados" informa a medição aos visitantes.
- O painel fica em `https://<código>.goatcounter.com`, com a conta do mantenedor.
