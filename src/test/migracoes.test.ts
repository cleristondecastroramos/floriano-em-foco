// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// Aplica as migrações reais num Postgres em memória (PGlite) e verifica permissões,
// RLS e as funções de ingestão. Os papéis do Supabase são criados aqui para o teste.

const raiz = join(__dirname, "..", "..", "supabase");
const pastaMigracoes = join(raiz, "migrations");
const migracoes = readdirSync(pastaMigracoes)
  .filter((nome) => nome.endsWith(".sql"))
  .sort();
const lerSql = (caminho: string) => readFileSync(caminho, "utf8");

const TOKEN = "token-de-teste-com-mais-de-32-caracteres-0123456789";
const hash = (token: string) => createHash("sha256").update(token, "utf8").digest("hex");

const lote = (valores: unknown[], extra: Record<string, unknown> = {}) => ({
  fonte: {
    codigo: "fonte_teste",
    nome: "Fonte de teste",
    orgao: "Órgão de teste",
    url: "https://exemplo.gov.br",
    licenca: "CC-BY 4.0",
    periodicidade: "anual",
  },
  indicadores: [
    {
      codigo: "teste_estabelecimentos",
      eixo: "saude",
      nome: "Estabelecimentos",
      descricao: "Número de estabelecimentos",
      unidade: "estabelecimentos",
      nivel_territorial: "municipio",
    },
  ],
  valores,
  ...extra,
});

let db: PGlite;

async function comoAnon<T>(fn: () => Promise<T>): Promise<T> {
  await db.exec("set role anon");
  try {
    return await fn();
  } finally {
    await db.exec("reset role");
  }
}

async function carregar(dados: unknown, token = TOKEN) {
  return comoAnon(async () => {
    const { rows } = await db.query<{ r: Record<string, number> }>(
      "select public.ingestao_carregar($1, $2::jsonb) as r",
      [token, JSON.stringify(dados)],
    );
    return rows[0]!.r;
  });
}

beforeAll(async () => {
  db = new PGlite();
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
    hash(TOKEN),
  ]);
}, 60_000);

describe("migrações", () => {
  it("registram cada migração aplicada", async () => {
    const { rows } = await db.query<{ nome: string }>(
      "select nome from interno.migracoes order by nome",
    );
    expect(rows.map((r) => r.nome)).toEqual(migracoes.map((m) => m.replace(/\.sql$/, "")));
  });

  it("não podem ser reaplicadas", async () => {
    await expect(db.exec(lerSql(join(pastaMigracoes, migracoes[0]!)))).rejects.toThrow(
      /duplicate key|duplicada/,
    );
    await db.exec("rollback");
  });

  it("trazem os territórios de referência com códigos do IBGE", async () => {
    const { rows } = await db.query<{ codigo: string }>(
      "select codigo from public.territorios order by codigo",
    );
    expect(rows.map((r) => r.codigo)).toEqual(["1", "22", "2203909"]);
  });
});

describe("permissões do papel anon", () => {
  it("lê as views de apresentação", async () => {
    await comoAnon(async () => {
      await db.query("select * from public.v_indicadores_recentes");
      await db.query("select * from public.v_valores");
      await db.query("select * from public.v_status_fontes");
    });
  });

  it("não escreve nas views", async () => {
    await expect(comoAnon(() => db.query("delete from public.v_status_fontes"))).rejects.toThrow(
      /permission denied/,
    );
  });

  it("não escreve diretamente nas tabelas", async () => {
    await expect(
      comoAnon(() =>
        db.query("insert into public.territorios (codigo, nome, nivel) values ('9', 'X', 'pais')"),
      ),
    ).rejects.toThrow(/permission denied/);
  });

  it("não lê as mensagens de erro das cargas nem o esquema interno", async () => {
    await expect(comoAnon(() => db.query("select erros from public.cargas"))).rejects.toThrow(
      /permission denied/,
    );
    await expect(comoAnon(() => db.query("select * from interno.tokens_ingestao"))).rejects.toThrow(
      /permission denied/,
    );
  });
});

describe("ingestao_carregar", () => {
  const valor = (periodo: string, v: number | null, situacao = "ok") => ({
    indicador_codigo: "teste_estabelecimentos",
    territorio_codigo: "2203909",
    periodo,
    valor: v,
    situacao,
  });

  it("recusa token inválido", async () => {
    await expect(carregar(lote([]), "token-errado-mas-longo-o-suficiente-0000000")).rejects.toThrow(
      /token de ingestão inválido/,
    );
  });

  it("carrega, registra a carga e é idempotente", async () => {
    const primeira = await carregar(lote([valor("2023-01-01", 10), valor("2024-01-01", 12)]));
    expect(primeira).toMatchObject({ valores_recebidos: 2, valores_alterados: 2 });

    const repetida = await carregar(lote([valor("2023-01-01", 10), valor("2024-01-01", 12)]));
    expect(repetida).toMatchObject({ valores_recebidos: 2, valores_alterados: 0 });

    const { rows } = await comoAnon(() =>
      db.query<{ status: string; linhas: number }>(
        "select status, linhas from public.cargas where fonte_codigo = 'fonte_teste' order by id",
      ),
    );
    expect(rows).toEqual([
      { status: "sucesso", linhas: 2 },
      { status: "sucesso", linhas: 2 },
    ]);
  });

  it("guarda valor suprimido como nulo, nunca como zero", async () => {
    await carregar(lote([valor("2022-01-01", null, "suprimido")]));
    const { rows } = await db.query<{ valor: string | null; situacao: string }>(
      "select valor, situacao from public.valores where periodo = '2022-01-01'",
    );
    expect(rows).toEqual([{ valor: null, situacao: "suprimido" }]);
  });

  it("recusa valor nulo com situação ok e desfaz o lote inteiro", async () => {
    const cargasAntes = await db.query("select 1 from public.cargas");
    await expect(carregar(lote([valor("2021-01-01", null)]))).rejects.toThrow(
      /valores_situacao_chk/,
    );
    const cargasDepois = await db.query("select 1 from public.cargas");
    expect(cargasDepois.rows.length).toBe(cargasAntes.rows.length);
  });

  it("recusa valores de indicador de outra fonte", async () => {
    const outra = lote([valor("2024-01-01", 1)], {
      fonte: { ...lote([]).fonte, codigo: "outra_fonte" },
      indicadores: [],
    });
    await expect(carregar(outra)).rejects.toThrow(/outra fonte/);
  });

  it("mostra o valor mais recente na view de resumo", async () => {
    const { rows } = await comoAnon(() =>
      db.query<{ periodo: string; valor: string }>(
        "select periodo::text, valor::text from public.v_indicadores_recentes where indicador_codigo = 'teste_estabelecimentos'",
      ),
    );
    expect(rows).toEqual([{ periodo: "2024-01-01", valor: "12" }]);
  });

  it("registra falhas com a função própria", async () => {
    const { rows } = await comoAnon(() =>
      db.query<{ id: number }>(
        "select public.ingestao_registrar_falha($1, 'fonte_teste', 'arquivo indisponível') as id",
        [TOKEN],
      ),
    );
    expect(rows[0]!.id).toBeGreaterThan(0);
    const { rows: status } = await comoAnon(() =>
      db.query<{ status_ultima_tentativa: string }>(
        "select status_ultima_tentativa from public.v_status_fontes where codigo = 'fonte_teste'",
      ),
    );
    expect(status[0]!.status_ultima_tentativa).toBe("falha");
  });
});

describe("seed de exemplo", () => {
  it("é aplicado, recusa cargas reais e é removido por completo", async () => {
    await db.exec(lerSql(join(raiz, "seed", "exemplo.sql")));
    await db.exec(lerSql(join(raiz, "seed", "exemplo.sql")));
    const { rows } = await db.query<{ total: number }>(
      "select count(*)::int as total from public.v_indicadores_recentes where exemplo",
    );
    expect(rows[0]!.total).toBe(6);

    await expect(
      carregar({ ...lote([]), fonte: { ...lote([]).fonte, codigo: "exemplo" }, indicadores: [] }),
    ).rejects.toThrow(/de exemplo/);

    await db.exec(lerSql(join(raiz, "seed", "remover_exemplo.sql")));
    const { rows: depois } = await db.query<{ total: number }>(
      "select count(*)::int as total from public.fontes where exemplo",
    );
    expect(depois[0]!.total).toBe(0);
  });
});
