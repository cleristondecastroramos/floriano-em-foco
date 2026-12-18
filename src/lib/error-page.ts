// Página HTML mínima usada quando a renderização no servidor falha por completo
// (não depende de React nem do CSS do app).
export function renderErrorPage(): string {
  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <title>Não foi possível carregar a página · Dados Públicos Floriano/PI</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      body { font: 16px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; background: #fbf9f4; color: #1d1f1e; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; }
      .card { max-width: 28rem; width: 100%; text-align: center; padding: 2rem; }
      h1 { font-size: 1.25rem; margin: 0 0 0.5rem; }
      p { color: #5c5a54; margin: 0 0 1.5rem; }
      .actions { display: flex; gap: 0.5rem; justify-content: center; flex-wrap: wrap; }
      a, button { padding: 0.5rem 1rem; border-radius: 0.375rem; font: inherit; cursor: pointer; text-decoration: none; border: 1px solid transparent; }
      a:focus-visible, button:focus-visible { outline: 3px solid #0b4f6c; outline-offset: 3px; }
      .primary { background: #0b4f6c; color: #fff; }
      .secondary { background: #fff; color: #1d1f1e; border-color: #1d1f1e; }
    </style>
  </head>
  <body>
    <main class="card">
      <h1>Não foi possível carregar a página</h1>
      <p>Ocorreu um erro no servidor. Tente novamente em instantes ou volte ao início.</p>
      <div class="actions">
        <button class="primary" type="button" onclick="location.reload()">Tentar novamente</button>
        <a class="secondary" href="/">Voltar ao início</a>
      </div>
    </main>
  </body>
</html>`;
}
