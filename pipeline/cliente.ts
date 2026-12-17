// Cliente das funções de ingestão (RPC via PostgREST). Usa só a chave pública
// (publishable) e o token de ingestão; o banco valida o token pelo hash.
// O token nunca aparece em mensagens de erro ou logs.
import type { Lote } from "./lote.ts";

export type ConfigIngestao = {
  url: string;
  chavePublica: string;
  token: string;
};

export type ResultadoCarga = {
  carga_id: number;
  valores_recebidos: number;
  valores_alterados: number;
};

type Fetch = typeof fetch;

export class ErroIngestao extends Error {
  override name = "ErroIngestao";
}

/** Lê a configuração do ambiente e falha citando só os nomes das variáveis. */
export function lerConfigIngestao(env: NodeJS.ProcessEnv = process.env): ConfigIngestao {
  const faltando = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "INGESTAO_TOKEN"].filter(
    (nome) => !env[nome],
  );
  if (faltando.length > 0) {
    throw new ErroIngestao(`variáveis de ambiente ausentes: ${faltando.join(", ")}`);
  }
  const chavePublica = env["SUPABASE_PUBLISHABLE_KEY"]!;
  if (chavePublica.startsWith("sb_secret_")) {
    throw new ErroIngestao("SUPABASE_PUBLISHABLE_KEY contém uma chave secreta; use a pública");
  }
  return {
    url: env["SUPABASE_URL"]!.replace(/\/+$/, ""),
    chavePublica,
    token: env["INGESTAO_TOKEN"]!,
  };
}

function cabecalhos(chave: string): Record<string, string> {
  const h: Record<string, string> = { apikey: chave, "Content-Type": "application/json" };
  // Chaves no formato novo (sb_...) não são JWT e não vão no Authorization.
  if (!chave.startsWith("sb_")) h["Authorization"] = `Bearer ${chave}`;
  return h;
}

async function chamarRpc(
  config: ConfigIngestao,
  funcao: string,
  corpo: Record<string, unknown>,
  fetchImpl: Fetch,
): Promise<unknown> {
  const resposta = await fetchImpl(`${config.url}/rest/v1/rpc/${funcao}`, {
    method: "POST",
    headers: cabecalhos(config.chavePublica),
    body: JSON.stringify({ p_token: config.token, ...corpo }),
    signal: AbortSignal.timeout(120_000),
  });
  const texto = await resposta.text();
  if (!resposta.ok) {
    let mensagem = texto.slice(0, 500);
    try {
      const json = JSON.parse(texto) as { message?: unknown };
      if (typeof json.message === "string") mensagem = json.message;
    } catch {
      // resposta sem JSON: fica o texto cru, já truncado
    }
    throw new ErroIngestao(`${funcao} respondeu ${resposta.status}: ${mensagem}`);
  }
  return texto ? JSON.parse(texto) : null;
}

export async function carregarLote(
  config: ConfigIngestao,
  lote: Lote,
  fetchImpl: Fetch = fetch,
): Promise<ResultadoCarga> {
  return (await chamarRpc(
    config,
    "ingestao_carregar",
    { p_lote: lote },
    fetchImpl,
  )) as ResultadoCarga;
}

export async function registrarFalha(
  config: ConfigIngestao,
  fonteCodigo: string,
  erro: string,
  fetchImpl: Fetch = fetch,
): Promise<void> {
  // Garante que o token não vaze para a tabela de cargas por engano.
  const seguro = erro.split(config.token).join("[token]");
  await chamarRpc(
    config,
    "ingestao_registrar_falha",
    { p_fonte_codigo: fonteCodigo, p_erro: seguro },
    fetchImpl,
  );
}
