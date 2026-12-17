import { queryOptions } from "@tanstack/react-query";
import type { Database } from "@/integrations/supabase/types";
import { listarIndicadores } from "./indicadores.functions";

export type Indicador = Database["public"]["Tables"]["indicadores"]["Row"];

export const eixos = [
  { id: "saude", nome: "Saúde" },
  { id: "educacao", nome: "Educação" },
  { id: "assistencia_social", nome: "Assistência Social" },
] as const;

export type Eixo = (typeof eixos)[number]["id"];

export function normalizarEixo(eixo?: string): Eixo {
  return eixos.find((item) => item.id === eixo)?.id ?? "saude";
}

export function filtrarIndicadores(indicadores: Indicador[], eixo: Eixo) {
  return indicadores.filter((indicador) => indicador.eixo === eixo);
}

export const indicadoresQueryOptions = () =>
  queryOptions({
    queryKey: ["indicadores"],
    queryFn: () => listarIndicadores(),
    staleTime: 60_000,
  });
