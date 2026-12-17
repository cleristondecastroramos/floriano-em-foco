// Postgres em memória (PGlite) com as migrações reais e os papéis do Supabase simulados.
// Usado pelos testes de migração e pelos testes do pipeline de ingestão.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

import { PGlite } from "@electric-sql/pglite";

const raiz = join(__dirname, "..", "..", "supabase");
export const pastaMigracoes = join(raiz, "migrations");
export const pastaSeed = join(raiz, "seed");
export const migracoes = readdirSync(pastaMigracoes)
  .filter((nome) => nome.endsWith(".sql"))
  .sort();
export const lerSql = (caminho: string) => readFileSync(caminho, "utf8");

export const TOKEN_TESTE = "token-de-teste-com-mais-de-32-caracteres-0123456789";
const hash = (token: string) => createHash("sha256").update(token, "utf8").digest("hex");

export type BancoDeTeste = {
  db: PGlite;
  comoAnon: <T>(fn: () => Promise<T>) => Promise<T>;
  carregar: (lote: unknown, token?: string) => Promise<Record<string, number>>;
};

export async function criarBancoDeTeste(): Promise<BancoDeTeste> {
  const db = new PGlite();
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
    grant usage on schema public to anon, authenticated, service_role;
    -- Mesmos privilégios padrão que o Supabase concede em objetos novos do esquema public.
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  `);
  for (const nome of migracoes) await db.exec(lerSql(join(pastaMigracoes, nome)));
  await db.query("insert into interno.tokens_ingestao (descricao, hash_sha256) values ($1, $2)", [
    "teste",
    hash(TOKEN_TESTE),
  ]);

  async function comoAnon<T>(fn: () => Promise<T>): Promise<T> {
    await db.exec("set role anon");
    try {
      return await fn();
    } finally {
      await db.exec("reset role");
    }
  }

  async function carregar(lote: unknown, token = TOKEN_TESTE) {
    return comoAnon(async () => {
      const { rows } = await db.query<{ r: Record<string, number> }>(
        "select public.ingestao_carregar($1, $2::jsonb) as r",
        [token, JSON.stringify(lote)],
      );
      return rows[0]!.r;
    });
  }

  return { db, comoAnon, carregar };
}
