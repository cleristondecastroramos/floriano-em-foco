import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

import { lerEnvServidor } from "@/lib/env";
import { CODIGO_IBGE_FLORIANO } from "@/lib/territorios";
import {
  colunasFonte,
  colunasIndicadorRecente,
  colunasValorNoMunicipio,
  colunasValorSerie,
  esquemaFonte,
  esquemaIndicadorRecente,
  esquemaCarga,
  esquemaStatusFonte,
  esquemaValorNoMunicipio,
  esquemaValorSerie,
  type FontePublica,
} from "@/types/banco";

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

/** Valida linhas lidas do banco; em caso de erro, registra no servidor e mostra mensagem genérica. */
function validar<T>(esquema: z.ZodType<T>, dados: unknown, oQue: string): T {
  const resultado = esquema.safeParse(dados);
  if (!resultado.success) {
    console.error(`${oQue} fora do formato esperado:`, z.prettifyError(resultado.error));
    throw new Error(`Não foi possível carregar ${oQue}.`);
  }
  return resultado.data;
}

function falhaDeConsulta(oQue: string, mensagem: string): never {
  console.error(`Falha ao consultar ${oQue}:`, mensagem);
  throw new Error(`Não foi possível carregar ${oQue}.`);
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

/**
 * Valores mais recentes nos territórios dentro de Floriano: bairros (2203909001…) e áreas
 * urbana e rural (2203909_urbana, 2203909_rural). No LIKE, "_" vale um caractere qualquer, então
 * o padrão exclui o próprio município. Usado no mapa e na página de cada indicador.
 */
export const listarValoresNoMunicipio = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await criarClientePublico()
    .from("v_indicadores_recentes")
    .select(colunasValorNoMunicipio)
    .like("territorio_codigo", `${CODIGO_IBGE_FLORIANO}_%`)
    .order("indicador_codigo")
    .order("territorio_codigo")
    .limit(5000);
  if (error) falhaDeConsulta("os valores por bairro", error.message);
  return validar(z.array(esquemaValorNoMunicipio), data, "os valores por bairro");
});

/** Aceita só códigos de indicador válidos (validação sem zod, que pesaria no navegador). */
export function validarCodigoIndicador(entrada: unknown): { codigo: string } {
  const codigo =
    typeof entrada === "object" && entrada !== null && "codigo" in entrada
      ? entrada.codigo
      : undefined;
  if (typeof codigo !== "string" || !/^[a-z0-9_]{1,80}$/.test(codigo)) {
    throw new Error("Código de indicador inválido.");
  }
  return { codigo };
}

/**
 * Um indicador de Floriano: dados do valor mais recente (com textos de leitura) e a série
 * completa, em ordem de período. `indicador` é null quando o código não existe.
 */
export const obterIndicador = createServerFn({ method: "GET" })
  .inputValidator(validarCodigoIndicador)
  .handler(async ({ data: { codigo } }) => {
    const cliente = criarClientePublico();
    const [recente, serie] = await Promise.all([
      cliente
        .from("v_indicadores_recentes")
        .select(colunasIndicadorRecente)
        .eq("indicador_codigo", codigo)
        .eq("territorio_codigo", CODIGO_IBGE_FLORIANO)
        .maybeSingle(),
      cliente
        .from("v_valores")
        .select(colunasValorSerie)
        .eq("indicador_codigo", codigo)
        .eq("territorio_codigo", CODIGO_IBGE_FLORIANO)
        .order("periodo")
        .limit(5000),
    ]);
    if (recente.error) falhaDeConsulta("o indicador", recente.error.message);
    if (serie.error) falhaDeConsulta("o indicador", serie.error.message);
    return {
      indicador: validar(esquemaIndicadorRecente.nullable(), recente.data, "o indicador"),
      serie: validar(z.array(esquemaValorSerie), serie.data, "o indicador"),
    };
  });

/** Fontes de dados públicas (sem as de exemplo), com a data da última carga bem-sucedida. */
export const listarFontes = createServerFn({ method: "GET" }).handler(
  async (): Promise<FontePublica[]> => {
    const cliente = criarClientePublico();
    const [fontes, status, tentativas] = await Promise.all([
      cliente.from("fontes").select(colunasFonte).eq("exemplo", false).order("nome"),
      cliente.from("v_status_fontes").select("codigo, ultima_carga_em"),
      cliente
        .from("cargas")
        .select("fonte_codigo, inicio, status")
        .order("inicio", { ascending: false })
        .limit(1000),
    ]);
    if (fontes.error) falhaDeConsulta("as fontes", fontes.error.message);
    if (status.error) falhaDeConsulta("as fontes", status.error.message);
    if (tentativas.error) falhaDeConsulta("as fontes", tentativas.error.message);
    const ultimaTentativa = new Map<string, FontePublica["ultima_tentativa"]>();
    for (const c of validar(z.array(esquemaCarga), tentativas.data, "as fontes")) {
      if (!ultimaTentativa.has(c.fonte_codigo)) {
        ultimaTentativa.set(c.fonte_codigo, { em: c.inicio, status: c.status });
      }
    }
    const lidas = validar(z.array(esquemaFonte), fontes.data, "as fontes");
    const cargas = new Map(
      validar(z.array(esquemaStatusFonte), status.data, "as fontes").map((s) => [
        s.codigo,
        s.ultima_carga_em,
      ]),
    );
    return lidas.map((f) => ({
      ...f,
      ultima_carga_em: cargas.get(f.codigo) ?? null,
      ultima_tentativa: ultimaTentativa.get(f.codigo) ?? null,
    }));
  },
);
