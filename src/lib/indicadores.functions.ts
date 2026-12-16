import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { lerEnvServidor } from "@/lib/env";

// Cliente público, só leitura: sem sessão e sem credenciais privilegiadas.
// As políticas RLS de SELECT controlam o acesso.
export const listarIndicadores = createServerFn({ method: "GET" }).handler(async () => {
  const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key } = lerEnvServidor();

  const client = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        // Chaves novas (sb_publishable_) não são JWT e não vão no cabeçalho Authorization.
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });

  const { data, error } = await client
    .from("indicadores")
    .select("id, eixo, nome, valor, unidade, ano, fonte, atualizado_em")
    .order("ano", { ascending: false })
    .order("id");

  if (error) {
    console.error("Falha ao consultar indicadores:", error.message);
    throw new Error("Não foi possível carregar os indicadores.");
  }
  return data;
});
