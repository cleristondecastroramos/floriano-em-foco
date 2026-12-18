// Servidor HTTP falso para testes de leitura por faixas (cabeçalho Range).

/** Servidor falso que atende pedidos de faixa (Range) sobre `arquivo`. */
export function servidorDeFaixas(arquivo: Uint8Array, pedidos: string[] = []) {
  return (async (_url: string, init?: RequestInit) => {
    const range = new Headers(init?.headers).get("Range") ?? "";
    pedidos.push(range);
    const m = /^bytes=(\d+)-(\d+)$/.exec(range);
    if (!m) return new Response(arquivo.slice(), { status: 200 });
    const inicio = Number(m[1]);
    const fim = Math.min(Number(m[2]), arquivo.length - 1);
    return new Response(arquivo.slice(inicio, fim + 1), {
      status: 206,
      headers: { "Content-Range": `bytes ${inicio}-${fim}/${arquivo.length}` },
    });
  }) as typeof fetch;
}
