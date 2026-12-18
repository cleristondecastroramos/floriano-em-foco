import { nomeDoEixo, type Eixo } from "@/lib/indicadores";
import { ICONES_DOS_EIXOS, estiloDoEixo } from "@/lib/temas";

/** Selo com ícone, cor e nome do tema. */
export function SeloTema({ eixo }: { eixo: Eixo }) {
  const Icone = ICONES_DOS_EIXOS[eixo];
  return (
    <span className="tema-selo" style={estiloDoEixo(eixo)}>
      <Icone size={16} aria-hidden="true" />
      {nomeDoEixo(eixo)}
    </span>
  );
}
