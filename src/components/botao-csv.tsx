import { useHydrated } from "@tanstack/react-router";
import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import { gerarCsv, nomeDoArquivoCsv } from "@/lib/csv";
import type { IndicadorRecente, ValorSerie } from "@/types/banco";

/** Baixa a série do indicador em CSV, gerado no próprio navegador. */
export function BotaoCsv({
  indicador,
  serie,
}: {
  indicador: IndicadorRecente;
  serie: ValorSerie[];
}) {
  // O arquivo é gerado no navegador: até o JavaScript carregar, o botão fica desativado.
  const pronto = useHydrated();

  function baixar() {
    const blob = new Blob([gerarCsv(indicador, serie)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = nomeDoArquivoCsv(indicador.indicador_codigo);
    document.body.append(link);
    link.click();
    link.remove();
    // Revogar na hora pode cancelar o download em alguns navegadores.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  return (
    <Button variant="outline" onClick={baixar} disabled={!pronto}>
      <Download aria-hidden="true" />
      Baixar dados (CSV)
    </Button>
  );
}
