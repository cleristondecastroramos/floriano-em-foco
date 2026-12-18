// Busca JSON com novas tentativas: as APIs públicas oscilam (tempo esgotado, conexão
// recusada, 5xx). Erros 4xx não são repetidos, porque indicam pedido errado.

export type OpcoesBusca = {
  tentativas?: number;
  timeoutMs?: number;
  esperaBaseMs?: number;
  fetchImpl?: typeof fetch;
};

export class ErroHttp extends Error {
  override name = "ErroHttp";
  readonly status: number | undefined;
  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

const dormir = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function buscarJson(url: string, opcoes: OpcoesBusca = {}): Promise<unknown> {
  return buscar(url, opcoes, {}, (r) => r.json());
}

/** Baixa um arquivo binário (por exemplo, um .zip) com as mesmas regras de novas tentativas. */
export function buscarBytes(url: string, opcoes: OpcoesBusca = {}): Promise<Uint8Array> {
  return buscar(url, { timeoutMs: 15 * 60_000, ...opcoes }, {}, async (r) => {
    return new Uint8Array(await r.arrayBuffer());
  });
}

/**
 * Baixa só os bytes de `inicio` a `fim` (inclusive) de um arquivo, com o cabeçalho Range.
 * Devolve também o tamanho total do arquivo, lido de Content-Range. Recusa servidor que
 * ignore o Range e mande o arquivo inteiro.
 */
export function buscarFaixa(
  url: string,
  inicio: number,
  fim: number,
  opcoes: OpcoesBusca = {},
): Promise<{ bytes: Uint8Array; total: number }> {
  const cabecalhos = { Range: `bytes=${inicio}-${fim}` };
  return buscar(url, { timeoutMs: 15 * 60_000, ...opcoes }, cabecalhos, async (r) => {
    const faixa = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(r.headers.get("content-range") ?? "");
    if (r.status !== 206 || !faixa || Number(faixa[1]) !== inicio) {
      throw new Error(`${new URL(url).host} não atendeu ao pedido de faixa (status ${r.status})`);
    }
    return { bytes: new Uint8Array(await r.arrayBuffer()), total: Number(faixa[3]) };
  });
}

async function buscar<T>(
  url: string,
  opcoes: OpcoesBusca,
  cabecalhos: Record<string, string>,
  ler: (resposta: Response) => Promise<T>,
): Promise<T> {
  const { tentativas = 4, timeoutMs = 60_000, esperaBaseMs = 3_000, fetchImpl = fetch } = opcoes;
  let ultimo: unknown;
  for (let i = 1; i <= tentativas; i++) {
    try {
      const resposta = await fetchImpl(url, {
        headers: cabecalhos,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (resposta.status >= 400 && resposta.status < 500) {
        throw new ErroHttp(`${new URL(url).host} respondeu ${resposta.status}`, resposta.status);
      }
      if (!resposta.ok) throw new Error(`${new URL(url).host} respondeu ${resposta.status}`);
      return await ler(resposta);
    } catch (e) {
      if (e instanceof ErroHttp) throw e;
      ultimo = e;
      if (i < tentativas) await dormir(esperaBaseMs * i);
    }
  }
  const motivo = descreverErro(ultimo);
  throw new Error(`falha ao buscar ${new URL(url).host} após ${tentativas} tentativas: ${motivo}`);
}

/** Mensagem do erro com a causa de rede, se houver (o fetch do Node esconde em `cause`). */
export function descreverErro(erro: unknown): string {
  if (!(erro instanceof Error)) return String(erro);
  const causa = erro.cause as { code?: unknown; message?: unknown } | undefined;
  const detalhe = [causa?.code, causa?.message].filter((x) => typeof x === "string").join(" ");
  return detalhe ? `${erro.message} (${detalhe})` : erro.message;
}
