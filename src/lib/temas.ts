import type { CSSProperties } from "react";
import {
  BookOpen,
  Briefcase,
  Droplets,
  HeartPulse,
  Leaf,
  MapPin,
  Users,
  Vote,
  Wifi,
  type LucideIcon,
} from "lucide-react";

import type { Eixo } from "@/lib/indicadores";

/** Ícone de cada tema: a cor nunca aparece sozinha, sempre com o ícone e o nome. */
export const ICONES_DOS_EIXOS: Record<Eixo, LucideIcon> = {
  saude: HeartPulse,
  educacao: BookOpen,
  assistencia_social: Users,
  economia: Briefcase,
  saneamento: Droplets,
  meio_ambiente: Leaf,
  conectividade: Wifi,
  participacao: Vote,
  contexto: MapPin,
};

/** Variável CSS `--cor` com a cor do tema (valores em src/design/tokens.css). */
export function estiloDoEixo(eixo: Eixo): CSSProperties {
  return { "--cor": `var(--eixo-${eixo})` } as CSSProperties;
}
