import { describe, expect, it } from "vitest";

import { cabecalhosDeSeguranca, comCabecalhosDeSeguranca } from "@/lib/seguranca";

describe("cabeçalhos de segurança", () => {
  it("acrescenta os cabeçalhos e mantém status, corpo e cabeçalhos existentes", async () => {
    const original = new Response("<p>oi</p>", {
      status: 404,
      headers: { "content-type": "text/html", "X-Frame-Options": "SAMEORIGIN" },
    });
    const resposta = comCabecalhosDeSeguranca(original);
    expect(resposta.status).toBe(404);
    expect(await resposta.text()).toBe("<p>oi</p>");
    expect(resposta.headers.get("content-type")).toBe("text/html");
    expect(resposta.headers.get("X-Frame-Options")).toBe("SAMEORIGIN");
    expect(resposta.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("bloqueia o site dentro de frames e plugins", () => {
    const csp = cabecalhosDeSeguranca["Content-Security-Policy"];
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("default-src 'self'");
  });
});

describe("CSP com a medição de acessos", () => {
  it("libera só o script e o envio do GoatCounter", () => {
    const csp = cabecalhosDeSeguranca["Content-Security-Policy"];
    expect(csp).toContain("script-src 'self' 'unsafe-inline' https://gc.zgo.at;");
    expect(csp).toContain("connect-src 'self' https://cleriston.goatcounter.com/count;");
  });
});
