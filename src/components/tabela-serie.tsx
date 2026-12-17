import { formatarPeriodo, formatarValor } from "@/lib/indicadores";
import type { Granularidade, ValorSerie } from "@/types/banco";

type Props = {
  serie: ValorSerie[];
  granularidade: Granularidade;
  casasDecimais: number;
  unidade: string;
  titulo: string;
};

/** Tabela com todos os valores da série, do mais recente para o mais antigo. */
export function TabelaSerie({ serie, granularidade, casasDecimais, unidade, titulo }: Props) {
  const linhas = [...serie].reverse();
  return (
    // Área com rolagem: focável e com nome, para quem navega pelo teclado (WCAG 2.1.1).
    <div className="table-wrapper" role="region" aria-label={titulo} tabIndex={0}>
      <table className="data-table">
        <caption>{titulo}</caption>
        <thead>
          <tr>
            <th scope="col">Período</th>
            <th scope="col" className="numeric">
              Valor ({unidade})
            </th>
            <th scope="col">Observação</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((v) => (
            <tr key={v.periodo}>
              <th scope="row">{formatarPeriodo(v.periodo, granularidade)}</th>
              <td className="numeric">
                {formatarValor({
                  valor: v.valor,
                  situacao: v.situacao,
                  casas_decimais: casasDecimais,
                })}
              </td>
              <td>{v.observacao ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
