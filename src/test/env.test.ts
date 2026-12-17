import { describe, expect, it } from "vitest";

import { ErroDeConfiguracao, ehChaveSecreta, lerEnvServidor } from "@/lib/env";

function jwtComPapel(role: string) {
  const codificar = (obj: object) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${codificar({ alg: "HS256" })}.${codificar({ role })}.assinatura`;
}

describe("lerEnvServidor", () => {
  it("aceita URL válida e chave pública", () => {
    const env = lerEnvServidor({
      SUPABASE_URL: "https://exemplo.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "sb_publishable_abc",
    });
    expect(env.SUPABASE_URL).toBe("https://exemplo.supabase.co");
  });

  it("lista as variáveis ausentes sem expor valores", () => {
    expect(() => lerEnvServidor({})).toThrowError(ErroDeConfiguracao);
    expect(() => lerEnvServidor({})).toThrowError(/SUPABASE_URL.*SUPABASE_PUBLISHABLE_KEY/);
  });

  it("recusa a chave de serviço", () => {
    expect(() =>
      lerEnvServidor({
        SUPABASE_URL: "https://exemplo.supabase.co",
        SUPABASE_PUBLISHABLE_KEY: "sb_secret_xyz",
      }),
    ).toThrowError(/chave pública/);
  });
});

describe("ehChaveSecreta", () => {
  it("identifica JWT com papel service_role", () => {
    expect(ehChaveSecreta(jwtComPapel("service_role"))).toBe(true);
    expect(ehChaveSecreta(jwtComPapel("anon"))).toBe(false);
    expect(ehChaveSecreta("sb_publishable_abc")).toBe(false);
  });
});
