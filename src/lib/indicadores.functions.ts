import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

import { lerEnvServidor } from "@/lib/env";
import { CODIGO_IBGE_FLORIANO } from "@/lib/territorios";
import { colunasIndicadorRecente, esquemaIndicadorRecente } from "@/types/banco";

// Cliente público, só leitura: sem sessão e sem credenciais privilegiadas.
// As políticas RLS de SELECT controlam o acesso.
function criarClientePublico() {
  const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key } = lerEnvServidor();
  return createClient(url, key, {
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
}

/** Valor mais recente de cada indicador para Floriano (view v_indicadores_recentes). */
export const listarIndicadores = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await criarClientePublico()
    .from("v_indicadores_recentes")
    .select(colunasIndicadorRecente)
    .eq("territorio_codigo", CODIGO_IBGE_FLORIANO)
    .order("eixo")
    .order("ordem");

  if (error) {
    console.error("Falha ao consultar indicadores:", error.message);
    throw new Error("Não foi possível carregar os indicadores.");
  }

  const resultado = z.array(esquemaIndicadorRecente).safeParse(data);
  if (!resultado.success) {
    console.error("Indicadores fora do formato esperado:", z.prettifyError(resultado.error));
    throw new Error("Não foi possível carregar os indicadores.");
  }
  return resultado.data;
});
