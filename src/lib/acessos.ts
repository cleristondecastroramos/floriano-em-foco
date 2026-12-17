import { URL_DO_SITE } from "@/lib/site";

/**
 * Medição de acessos com o GoatCounter (código aberto, sem cookies e sem dados pessoais).
 * Documentação conferida em 17/12/2026: https://www.goatcounter.com/help/js e /help/csp.
 *
 * Código do site no GoatCounter (o "MYCODE" de MYCODE.goatcounter.com). Não é segredo.
 * Vazio = medição desligada.
 */
export const CODIGO_GOATCOUNTER = "cleriston";

export const SCRIPT_GOATCOUNTER = "https://gc.zgo.at/count.js";

export function enderecoDeContagem(codigo = CODIGO_GOATCOUNTER): string | null {
  return /^[a-z0-9-]{2,50}$/.test(codigo) ? `https://${codigo}.goatcounter.com/count` : null;
}

/** Só conta acessos no endereço público (não em localhost nem em previews do Vercel). */
export function deveMedir(hostname: string, codigo = CODIGO_GOATCOUNTER): boolean {
  return enderecoDeContagem(codigo) !== null && hostname === new URL(URL_DO_SITE).hostname;
}

type GoatCounter = { count?: (vars: { path: string }) => void };

/** Carrega o count.js uma vez, sem contagem automática (a contagem é feita a cada página). */
export function carregarGoatCounter() {
  const endereco = enderecoDeContagem();
  if (!endereco || document.querySelector("script[data-goatcounter]")) return;
  const script = document.createElement("script");
  script.async = true;
  script.src = SCRIPT_GOATCOUNTER;
  script.dataset["goatcounter"] = endereco;
  script.dataset["goatcounterSettings"] = JSON.stringify({ no_onload: true });
  document.head.append(script);
}

/** Conta uma página; espera o script carregar (até ~10 s) e desiste em silêncio. */
export function contarPagina(caminho: string) {
  let tentativas = 0;
  const tentar = () => {
    const gc = (window as unknown as { goatcounter?: GoatCounter }).goatcounter;
    if (gc?.count) {
      gc.count({ path: caminho });
    } else if (tentativas++ < 50) {
      setTimeout(tentar, 200);
    }
  };
  tentar();
}
