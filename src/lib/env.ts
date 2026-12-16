import { z } from "zod";

/**
 * Variáveis de ambiente lidas no servidor (server functions e SSR).
 * Só a chave PÚBLICA do Supabase é aceita: a validação recusa chaves secretas
 * para que um erro de configuração não exponha permissões de escrita.
 */
const esquemaEnvServidor = z.object({
  SUPABASE_URL: z.url({ message: "deve ser uma URL válida" }),
  SUPABASE_PUBLISHABLE_KEY: z
    .string({ message: "é obrigatória" })
    .min(1, { message: "é obrigatória" })
    .refine((chave) => !ehChaveSecreta(chave), {
      message: "deve ser a chave pública (publishable/anon), nunca a chave de serviço",
    }),
});

export type EnvServidor = z.infer<typeof esquemaEnvServidor>;

export class ErroDeConfiguracao extends Error {
  constructor(problemas: string[]) {
    super(`Configuração inválida: ${problemas.join("; ")}.`);
    this.name = "ErroDeConfiguracao";
  }
}

/** Valida as variáveis do servidor. A mensagem de erro cita nomes, nunca valores. */
export function lerEnvServidor(
  fonte: Record<string, string | undefined> = process.env,
): EnvServidor {
  const resultado = esquemaEnvServidor.safeParse({
    SUPABASE_URL: fonte["SUPABASE_URL"],
    SUPABASE_PUBLISHABLE_KEY: fonte["SUPABASE_PUBLISHABLE_KEY"],
  });
  if (!resultado.success) {
    throw new ErroDeConfiguracao(
      resultado.error.issues.map((problema) => `${problema.path.join(".")} ${problema.message}`),
    );
  }
  return resultado.data;
}

/** Detecta chaves secretas no formato novo (sb_secret_) e JWTs com papel service_role. */
export function ehChaveSecreta(chave: string): boolean {
  if (chave.startsWith("sb_secret_")) return true;
  const partes = chave.split(".");
  const carga = partes[1];
  if (partes.length !== 3 || carga === undefined) return false;
  try {
    const json = atob(carga.replace(/-/g, "+").replace(/_/g, "/"));
    const { role } = JSON.parse(json) as { role?: unknown };
    return role === "service_role";
  } catch {
    return false;
  }
}
