# Floriano em Foco

Crie a versão inicial de um painel web chamado "Floriano em Foco" (dados públicos de Floriano-PI). Interface em português do Brasil. Seja mínimo e não adicione nada além do pedido.

Requisitos:

1. Ative o Lovable Cloud e crie uma tabela "indicadores" com as colunas: id, eixo (saude, educacao ou assistencia_social), nome, valor (numérico), unidade, ano, fonte, atualizado_em.

2. Leitura pública da tabela, sem login. Sem autenticação.

3. Insira 6 linhas de exemplo fictícias, 2 por eixo, com o texto "dado de exemplo" no campo fonte.

4. Uma única página com título, três abas (Saúde, Educação, Assistência Social) e, em cada aba, cards com nome, valor, ano e fonte, lidos da tabela.

5. Sem gráficos, sem páginas extras, sem animações. Layout simples e responsivo.

Mantenha o código simples e organizado, para eu continuar o desenvolvimento no GitHub.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/ca204f45-7950-4778-9edb-966a2074954f).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
