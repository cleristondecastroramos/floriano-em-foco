// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import {
  carregarLote,
  lerConfigIngestao,
  registrarFalha,
  type ConfigIngestao,
} from "../cliente.ts";
import { executar, resumir, type ModuloFonte } from "../executar.ts";
import { substituirVariavel } from "../gerar-token-local.ts";
import { validarLote, type Lote } from "../lote.ts";

const config: ConfigIngestao = {
  url: "https://projeto.supabase.co",
  chavePublica: "sb_publishable_teste",
  token: "token-secreto-de-teste-0123456789abcdef",
};

const lote: Lote = validarLote({
  fonte: {
    codigo: "fonte_teste",
    nome: "Fonte",
    orgao: "Órgão",
    url: "https://exemplo.gov.br",
    licenca: "CC-BY 4.0",
    periodicidade: "anual",
    descricao: "",
  },
  territorios: [],
  indicadores: [
    {
      codigo: "teste",
      eixo: "saude",
      nome: "Teste",
      descricao: "Teste",
      unidade: "un",
      granularidade: "anual",
      nivel_territorial: "municipio",
      formula: "",
      como_ler: "",
      limitacoes: "",
      casas_decimais: 0,
      ordem: 0,
    },
  ],
  valores: [
    {
      indicador_codigo: "teste",
      territorio_codigo: "2203909",
      periodo: "2024-01-01",
      valor: null,
      situacao: "suprimido",
      observacao: null,
    },
  ],
});

function fetchFalso(status: number, corpo: unknown) {
  return vi.fn(
    async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(corpo), { status }),
  );
}

describe("lote", () => {
  it("recusa valor zero disfarçado e valores repetidos", () => {
    const base = structuredClone(lote);
    base.valores[0] = { ...base.valores[0]!, valor: 0, situacao: "suprimido" };
    expect(() => validarLote(base)).toThrow(/situação é ok/);

    const repetido = structuredClone(lote);
    repetido.valores.push(repetido.valores[0]!);
    expect(() => validarLote(repetido)).toThrow(/repetido/);
  });
});

describe("configuração", () => {
  it("lista só os nomes das variáveis ausentes", () => {
    expect(() => lerConfigIngestao({ SUPABASE_URL: "https://x.supabase.co" })).toThrow(
      "variáveis de ambiente ausentes: SUPABASE_PUBLISHABLE_KEY, INGESTAO_TOKEN",
    );
  });

  it("recusa chave secreta", () => {
    expect(() =>
      lerConfigIngestao({
        SUPABASE_URL: "https://x.supabase.co",
        SUPABASE_PUBLISHABLE_KEY: "sb_secret_abc",
        INGESTAO_TOKEN: "t",
      }),
    ).toThrow(/chave secreta/);
  });
});

describe("cliente", () => {
  it("chama a RPC com a chave pública e o token no corpo", async () => {
    const f = fetchFalso(200, { carga_id: 7, valores_recebidos: 1, valores_alterados: 1 });
    const r = await carregarLote(config, lote, f as unknown as typeof fetch);
    expect(r.carga_id).toBe(7);
    const [url, init] = f.mock.calls[0]!;
    expect(url).toBe("https://projeto.supabase.co/rest/v1/rpc/ingestao_carregar");
    expect(init?.headers).toEqual({
      apikey: "sb_publishable_teste",
      "Content-Type": "application/json",
    });
    expect(JSON.parse(String(init?.body))).toEqual({ p_token: config.token, p_lote: lote });
  });

  it("repassa a mensagem do banco em caso de erro", async () => {
    const f = fetchFalso(401, { code: "28000", message: "token de ingestão inválido" });
    await expect(carregarLote(config, lote, f as unknown as typeof fetch)).rejects.toThrow(
      "ingestao_carregar respondeu 401: token de ingestão inválido",
    );
  });

  it("não grava o token na mensagem de falha", async () => {
    const f = fetchFalso(200, null);
    await registrarFalha(config, lote.fonte, `erro com ${config.token}`, f as never);
    const corpo = JSON.parse(String(f.mock.calls[0]![1]?.body));
    expect(corpo.p_erro).toBe("erro com [token]");
    expect(corpo.p_fonte).toEqual(lote.fonte);
  });
});

describe("execução", () => {
  const boa: ModuloFonte = {
    CODIGO_FONTE: "fonte_teste",
    FONTE: lote.fonte,
    extrair: async () => ({}),
    transformar: () => lote,
  };
  const ruim: ModuloFonte = {
    CODIGO_FONTE: "fonte_ruim",
    FONTE: { ...lote.fonte, codigo: "fonte_ruim" },
    extrair: async () => {
      throw new Error("servidor fora do ar");
    },
    transformar: () => lote,
  };

  it("modo seco não envia nada", async () => {
    const carregar = vi.fn();
    const [r] = await executar([boa], { seco: true, config }, { carregar });
    expect(carregar).not.toHaveBeenCalled();
    expect(resumir(r!)).toContain("não enviado (modo seco)");
    expect(resumir(r!)).toContain("suprimido 1");
  });

  it("a falha de uma fonte é registrada e não impede as outras", async () => {
    const carregar = vi.fn(async () => ({
      carga_id: 1,
      valores_recebidos: 1,
      valores_alterados: 0,
    }));
    const falhar = vi.fn(async () => undefined);
    const resultados = await executar([ruim, boa], { seco: false, config }, { carregar, falhar });
    expect(resultados.map((r) => r.ok)).toEqual([false, true]);
    expect(falhar).toHaveBeenCalledWith(config, ruim.FONTE, "servidor fora do ar");
    expect(carregar).toHaveBeenCalledTimes(1);
  });

  it("fonte bloqueada roda no modo seco, mas não baixa nem grava fora dele", async () => {
    const extrair = vi.fn(async () => ({}));
    const bloqueada: ModuloFonte = { ...boa, extrair, BLOQUEIO: "licença por confirmar" };
    const carregar = vi.fn();
    const falhar = vi.fn();
    const [seco] = await executar([bloqueada], { seco: true, config }, { carregar });
    expect(seco?.ok).toBe(true);
    extrair.mockClear();
    const [real] = await executar([bloqueada], { seco: false, config }, { carregar, falhar });
    expect(real).toEqual({
      fonte: "fonte_teste",
      ok: false,
      erro: "bloqueada: licença por confirmar",
    });
    expect(extrair).not.toHaveBeenCalled();
    expect(carregar).not.toHaveBeenCalled();
    expect(falhar).not.toHaveBeenCalled();
  });
});

describe("token local", () => {
  it("substitui ou acrescenta INGESTAO_TOKEN sem mexer no resto do .env", () => {
    expect(substituirVariavel("A=1\nINGESTAO_TOKEN=velho\nB=2\n", "INGESTAO_TOKEN", "novo")).toBe(
      "A=1\nINGESTAO_TOKEN=novo\nB=2\n",
    );
    expect(substituirVariavel("A=1", "INGESTAO_TOKEN", "novo")).toBe("A=1\nINGESTAO_TOKEN=novo\n");
    expect(substituirVariavel("", "INGESTAO_TOKEN", "novo")).toBe("INGESTAO_TOKEN=novo\n");
  });
});
