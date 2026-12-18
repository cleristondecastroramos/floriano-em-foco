import { Link } from "@tanstack/react-router";

import { comUnidade, formatarValor } from "@/lib/indicadores";
import type { ValorNoMunicipio } from "@/types/banco";

const ordemDoNivel = (v: ValorNoMunicipio) => (v.territorio_nivel === "situacao" ? 0 : 1);

/**
 * Valores do indicador dentro de Floriano: primeiro as áreas urbana e rural, depois os bairros
 * em ordem alfabética, com link para ver no mapa.
 */
export function TabelaNoMunicipio({
  codigo,
  nome,
  valores,
}: {
  codigo: string;
  nome: string;
  valores: ValorNoMunicipio[];
}) {
  const linhas = [...valores].sort(
    (a, b) =>
      ordemDoNivel(a) - ordemDoNivel(b) ||
      (a.territorio_nivel === "situacao"
        ? a.territorio_codigo.endsWith("_urbana")
          ? -1
          : 1
        : a.territorio_nome.localeCompare(b.territorio_nome, "pt-BR")),
  );
  const temBairros = valores.some((v) => v.territorio_nivel === "bairro");
  const titulo = `${nome}, por ${temBairros ? "bairro e por " : ""}área urbana e rural`;
  return (
    <section aria-labelledby="no-municipio">
      <div className="section-heading">
        <h2 id="no-municipio">Por {temBairros ? "bairro e por " : ""}área</h2>
        <Link
          to="/mapa"
          search={temBairros ? { indicador: codigo } : { divisao: "situacao", indicador: codigo }}
          className="table-link"
        >
          Ver no mapa
        </Link>
      </div>
      <div className="table-wrapper" role="region" aria-label={titulo} tabIndex={0}>
        <table className="data-table">
          <caption>{titulo}</caption>
          <thead>
            <tr>
              <th scope="col">{temBairros ? "Bairro ou área" : "Área"}</th>
              <th scope="col" className="numeric">
                Valor ({linhas[0]?.unidade})
              </th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((v) => (
              <tr key={v.territorio_codigo}>
                <th scope="row">
                  {v.territorio_nivel === "situacao"
                    ? v.territorio_codigo.endsWith("_urbana")
                      ? "Área urbana"
                      : "Área rural"
                    : v.territorio_nome}
                </th>
                <td className="numeric">
                  {v.situacao === "ok" ? comUnidade(formatarValor(v), v.unidade) : formatarValor(v)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
