/**
 * Cabeçalhos de segurança aplicados a toda resposta do servidor (páginas e server functions).
 * Ficam aqui, e não no vercel.json, porque o Nitro publica no Vercel pela Build Output API,
 * que não lê cabeçalhos do vercel.json. O HSTS já é enviado pelo próprio Vercel.
 *
 * O CSP permite scripts inline porque o SSR do TanStack Start embute os dados da página em
 * <script> inline; tudo o mais fica restrito à própria origem, exceto as imagens do mapa de
 * fundo da página /mapa (src/lib/mapa.ts).
 */
import { SCRIPT_GOATCOUNTER, enderecoDeContagem } from "@/lib/acessos";
import { mapaDeFundo } from "@/lib/mapa";

// Medição de acessos (GoatCounter), quando ligada: o script e o endereço de contagem.
const goatcounter = enderecoDeContagem();
const scriptsExternos = goatcounter ? ` ${new URL(SCRIPT_GOATCOUNTER).origin}` : "";
const conexoesExternas = goatcounter ? ` ${goatcounter}` : "";

export const politicaDeConteudo = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${scriptsExternos}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: ${mapaDeFundo.origem}`,
  "font-src 'self'",
  `connect-src 'self'${conexoesExternas}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

export const cabecalhosDeSeguranca: Record<string, string> = {
  "Content-Security-Policy": politicaDeConteudo,
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "Cross-Origin-Opener-Policy": "same-origin",
};

/** Devolve a resposta com os cabeçalhos de segurança, sem sobrescrever os já definidos. */
export function comCabecalhosDeSeguranca(resposta: Response): Response {
  const headers = new Headers(resposta.headers);
  for (const [nome, valor] of Object.entries(cabecalhosDeSeguranca)) {
    if (!headers.has(nome)) headers.set(nome, valor);
  }
  return new Response(resposta.body, {
    status: resposta.status,
    statusText: resposta.statusText,
    headers,
  });
}
