// @vitest-environment node
import { join } from "node:path";

import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

import {
  criarBancoDeTeste,
  lerSql,
  migracoes,
  pastaMigracoes,
  pastaSeed,
  TOKEN_TESTE as TOKEN,
  type BancoDeTeste,
} from "./banco-de-teste";

// Aplica as migrações reais num Postgres em memória (PGlite) e verifica permissões,
// RLS e as funções de ingestão. Os papéis do Supabase são simulados em banco-de-teste.ts.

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
let comoAnon: BancoDeTeste["comoAnon"];
let carregar: BancoDeTeste["carregar"];

beforeAll(async () => {
  ({ db, comoAnon, carregar } = await criarBancoDeTeste());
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

  it("aceita indicador bienal, como o Ideb", async () => {
    const bienal = lote([], {
      indicadores: [
        {
          codigo: "teste_ideb",
          eixo: "educacao",
          nome: "Ideb de teste",
          descricao: "Índice bienal",
          unidade: "nota",
          granularidade: "bienal",
          nivel_territorial: "municipio",
          casas_decimais: 1,
        },
      ],
    });
    bienal.valores = [
      {
        indicador_codigo: "teste_ideb",
        territorio_codigo: "2203909",
        periodo: "2023-01-01",
        valor: 5.4,
        situacao: "ok",
        observacao: null,
      },
    ];
    await carregar(bienal);
    const { rows } = await comoAnon(() =>
      db.query<{ granularidade: string; valor: string }>(
        "select granularidade::text, valor::text from public.v_indicadores_recentes where indicador_codigo = 'teste_ideb'",
      ),
    );
    expect(rows).toEqual([{ granularidade: "bienal", valor: "5.4" }]);
  });

  it("aceita os eixos novos da Fase E, antes de contexto", async () => {
    const economia = lote([], {
      indicadores: [
        {
          codigo: "teste_pib",
          eixo: "economia",
          nome: "PIB de teste",
          descricao: "Produto interno bruto",
          unidade: "milhões de reais",
          nivel_territorial: "municipio",
        },
      ],
    });
    economia.valores = [
      {
        indicador_codigo: "teste_pib",
        territorio_codigo: "2203909",
        periodo: "2023-01-01",
        valor: 1693.5,
        situacao: "ok",
        observacao: null,
      },
    ];
    await carregar(economia);
    const { rows } = await comoAnon(() =>
      db.query<{ eixo: string }>(
        "select eixo::text from public.v_indicadores_recentes where indicador_codigo = 'teste_pib'",
      ),
    );
    expect(rows).toEqual([{ eixo: "economia" }]);
    const ordem = await db.query<{ eixos: string[] }>(
      "select enum_range(null::public.eixo)::text[] as eixos",
    );
    expect(ordem.rows[0]?.eixos).toEqual([
      "saude",
      "educacao",
      "assistencia_social",
      "economia",
      "saneamento",
      "meio_ambiente",
      "conectividade",
      "participacao",
      "contexto",
    ]);
  });

  const falhar = (fonte: Record<string, unknown>) =>
    comoAnon(() =>
      db.query<{ id: number }>(
        "select public.ingestao_registrar_falha($1, $2::jsonb, 'arquivo indisponível') as id",
        [TOKEN, JSON.stringify(fonte)],
      ),
    );
  const statusDe = async (codigo: string) =>
    (
      await comoAnon(() =>
        db.query<{ status_ultima_tentativa: string; nome: string }>(
          "select status_ultima_tentativa, nome from public.v_status_fontes where codigo = $1",
          [codigo],
        ),
      )
    ).rows[0];

  it("registra falhas com a função própria", async () => {
    const { rows } = await falhar(lote([]).fonte);
    expect(rows[0]!.id).toBeGreaterThan(0);
    expect((await statusDe("fonte_teste"))!.status_ultima_tentativa).toBe("falha");
  });

  it("registra falha de fonte que ainda não foi carregada, sem alterar fonte existente", async () => {
    const nova = { ...lote([]).fonte, codigo: "fonte_nova", nome: "Fonte nova" };
    await falhar(nova);
    expect(await statusDe("fonte_nova")).toEqual({
      status_ultima_tentativa: "falha",
      nome: "Fonte nova",
    });

    await falhar({ ...nova, nome: "Nome trocado numa falha" });
    expect((await statusDe("fonte_nova"))!.nome).toBe("Fonte nova");
  });

  it("recusa falha sem código de fonte ou com token inválido", async () => {
    await expect(falhar({ nome: "sem código" })).rejects.toThrow(/fonte sem codigo/);
    await expect(
      comoAnon(() =>
        db.query("select public.ingestao_registrar_falha($1, '{}'::jsonb, 'x')", [
          "token-errado-mas-longo-o-suficiente-0000000",
        ]),
      ),
    ).rejects.toThrow(/token de ingestão inválido/);
  });

  it("não deixa a versão antiga da função exposta", async () => {
    const { rows } = await db.query<{ args: string }>(
      `select pg_get_function_identity_arguments(p.oid) as args from pg_proc p
       join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname = 'ingestao_registrar_falha'`,
    );
    expect(rows.map((r) => r.args)).toEqual(["p_token text, p_fonte jsonb, p_erro text"]);
  });
});

describe("territórios dentro do município (bairro e situação)", () => {
  const fonte = {
    codigo: "fonte_territorio",
    nome: "Fonte por bairro",
    orgao: "Órgão de teste",
    url: "https://exemplo.gov.br",
    licenca: "CC-BY 4.0",
    periodicidade: "decenal",
  };
  const territorios = [
    {
      codigo: "2203909001",
      nome: "Centro",
      nivel: "bairro",
      uf: "PI",
      pai_codigo: "2203909",
      ano_malha: 2022,
    },
    {
      codigo: "2203909_urbana",
      nome: "Floriano (área urbana)",
      nivel: "situacao",
      uf: "PI",
      pai_codigo: "2203909",
      ano_malha: 2022,
    },
  ];
  const indicador = {
    codigo: "teste_populacao_censo",
    eixo: "contexto",
    nome: "População no Censo",
    descricao: "Teste",
    unidade: "pessoas",
    nivel_territorial: "bairro",
  };
  const v = (territorio_codigo: string, valor: number) => ({
    indicador_codigo: "teste_populacao_censo",
    territorio_codigo,
    periodo: "2022-01-01",
    valor,
    situacao: "ok",
  });

  it("carrega bairro e área urbana ligados ao município, com o ano da malha", async () => {
    await carregar({
      fonte,
      territorios,
      indicadores: [indicador],
      valores: [v("2203909", 100), v("2203909001", 10), v("2203909_urbana", 90)],
    });
    const { rows } = await comoAnon(() =>
      db.query<{ codigo: string; nivel: string; pai_codigo: string; ano_malha: number }>(
        "select codigo, nivel::text, pai_codigo, ano_malha from public.territorios where pai_codigo = '2203909' order by codigo",
      ),
    );
    expect(rows).toEqual([
      { codigo: "2203909001", nivel: "bairro", pai_codigo: "2203909", ano_malha: 2022 },
      { codigo: "2203909_urbana", nivel: "situacao", pai_codigo: "2203909", ano_malha: 2022 },
    ]);
  });

  it("não mistura valores por bairro nos cartões e na série do município", async () => {
    // Mesmas consultas que o site faz: sempre filtradas pelo código de Floriano.
    const { rows: cartoes } = await comoAnon(() =>
      db.query<{ territorio_codigo: string; valor: string }>(
        "select territorio_codigo, valor::text from public.v_indicadores_recentes where territorio_codigo = '2203909' and indicador_codigo = 'teste_populacao_censo'",
      ),
    );
    expect(cartoes).toEqual([{ territorio_codigo: "2203909", valor: "100" }]);
    const { rows: serie } = await comoAnon(() =>
      db.query<{ valor: string }>(
        "select valor::text from public.v_valores where territorio_codigo = '2203909' and indicador_codigo = 'teste_populacao_censo'",
      ),
    );
    expect(serie).toEqual([{ valor: "100" }]);
    // Sem o filtro, a view traz uma linha por território: é por isso que o filtro é obrigatório.
    const { rows: todos } = await comoAnon(() =>
      db.query<{ total: number }>(
        "select count(*)::int as total from public.v_indicadores_recentes where indicador_codigo = 'teste_populacao_censo'",
      ),
    );
    expect(todos[0]!.total).toBe(3);
  });

  it("recusa código de território fora do padrão", async () => {
    for (const codigo of ["2203909_centro", "2203909-urbana", "abc"]) {
      await expect(
        carregar({
          fonte,
          territorios: [{ codigo, nome: "X", nivel: "situacao", uf: "PI", pai_codigo: "2203909" }],
          indicadores: [],
          valores: [],
        }),
      ).rejects.toThrow(/territorios_codigo_check/);
    }
  });

  it("guarda a hierarquia de indicadores compostos", async () => {
    await carregar({
      fonte,
      indicadores: [
        { ...indicador, codigo: "teste_indice", nome: "Índice", nivel_territorial: "municipio" },
        {
          ...indicador,
          codigo: "teste_dimensao",
          nome: "Dimensão",
          nivel_territorial: "municipio",
          pai_codigo: "teste_indice",
        },
      ],
      valores: [],
    });
    const { rows } = await comoAnon(() =>
      db.query<{ pai_codigo: string }>(
        "select pai_codigo from public.indicadores where codigo = 'teste_dimensao'",
      ),
    );
    expect(rows).toEqual([{ pai_codigo: "teste_indice" }]);
  });
});

describe("farol de desempenho (IPS)", () => {
  const fonte = {
    codigo: "fonte_farol",
    nome: "Fonte com farol",
    orgao: "Órgão de teste",
    url: "https://exemplo.org",
    licenca: "CC-BY 4.0",
    periodicidade: "anual",
  };
  const indicador = {
    codigo: "teste_indice_farol",
    eixo: "contexto",
    nome: "Índice com farol",
    descricao: "Teste",
    unidade: "pontos (0 a 100)",
    nivel_territorial: "municipio",
  };
  const valor = (farol: string | undefined, nota = 60.75) => ({
    indicador_codigo: "teste_indice_farol",
    territorio_codigo: "2203909",
    periodo: "2026-01-01",
    valor: nota,
    situacao: "ok",
    ...(farol ? { farol } : {}),
  });

  it("guarda o farol do valor e o mostra nas duas views", async () => {
    await carregar({ fonte, indicadores: [indicador], valores: [valor("forte")] });
    for (const view of ["v_valores", "v_indicadores_recentes"]) {
      const { rows } = await comoAnon(() =>
        db.query<{ farol: string }>(
          `select farol::text from public.${view} where indicador_codigo = 'teste_indice_farol' and territorio_codigo = '2203909'`,
        ),
      );
      expect(rows).toEqual([{ farol: "forte" }]);
    }
  });

  it("atualiza o farol quando só ele muda e aceita lote sem farol", async () => {
    const r = await carregar({ fonte, indicadores: [indicador], valores: [valor("fraco")] });
    expect(r).toMatchObject({ valores_alterados: 1 });
    await carregar({ fonte, indicadores: [indicador], valores: [valor(undefined)] });
    const { rows } = await comoAnon(() =>
      db.query<{ farol: string | null }>(
        "select farol::text from public.valores where indicador_codigo = 'teste_indice_farol'",
      ),
    );
    expect(rows).toEqual([{ farol: null }]);
  });

  it("recusa farol fora da lista", async () => {
    await expect(
      carregar({ fonte, indicadores: [indicador], valores: [valor("verde")] }),
    ).rejects.toThrow(/farol/);
  });
});

describe("seed de exemplo", () => {
  it("é aplicado, recusa cargas reais e é removido por completo", async () => {
    await db.exec(lerSql(join(pastaSeed, "exemplo.sql")));
    await db.exec(lerSql(join(pastaSeed, "exemplo.sql")));
    const { rows } = await db.query<{ total: number }>(
      "select count(*)::int as total from public.v_indicadores_recentes where exemplo",
    );
    expect(rows[0]!.total).toBe(6);

    await expect(
      carregar({ ...lote([]), fonte: { ...lote([]).fonte, codigo: "exemplo" }, indicadores: [] }),
    ).rejects.toThrow(/de exemplo/);

    await db.exec(lerSql(join(pastaSeed, "remover_exemplo.sql")));
    const { rows: depois } = await db.query<{ total: number }>(
      "select count(*)::int as total from public.fontes where exemplo",
    );
    expect(depois[0]!.total).toBe(0);
  });
});
