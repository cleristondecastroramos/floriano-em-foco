import { Info } from "lucide-react";

import { AVISO_COMPARABILIDADE } from "@/lib/ips";

/** Aviso do IPS Brasil sobre a comparação entre edições. */
export function AvisoComparabilidade() {
  return (
    <div className="example-notice" role="note">
      <Info size={18} aria-hidden="true" />
      <p>
        <strong>Atenção:</strong> {AVISO_COMPARABILIDADE}
      </p>
    </div>
  );
}
