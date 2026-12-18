import { useSuspenseQuery } from "@tanstack/react-query";

import { formatarData, formatarValor, ipsQueryOptions } from "@/lib/indicadores";
import { CitacaoIps } from "@/features/ips/citacao";
import { EDICOES_IPS, valoresPorEdicao } from "@/lib/ips";

import { AvisoComparabilidade } from "./aviso";
import { LegendaFarol, SeloFarol } from "./farol";

type Props = { codigo: string; nome: string; unidade: string; casasDecimais: number };

/**
 * Valores de um item do IPS em cada edição, em tabela e sem gráfico: as edições não são
 * estritamente comparáveis, então não ligamos os pontos com uma linha.
 */
export function TabelaEdicoesIps({ codigo, nome, unidade, casasDecimais }: Props) {
  const { data } = useSuspenseQuery(ipsQueryOptions());
  const valores = valoresPorEdicao(data?.valores ?? [], codigo);
  const titulo = `${nome} em Floriano, por edição do IPS Brasil`;
  const relatorio = (periodo: string) =>
    EDICOES_IPS.find((e) => periodo.startsWith(e.ano))?.relatorio;
  return (
    <section aria-labelledby="edicoes">
      <div className="section-heading">
        <h2 id="edicoes">Por edição do IPS Brasil</h2>
      </div>
      <AvisoComparabilidade />
      <div className="table-wrapper" role="region" aria-label={titulo} tabIndex={0}>
        <table className="data-table">
          <caption>{titulo}</caption>
          <thead>
            <tr>
              <th scope="col">Edição</th>
              <th scope="col" className="numeric">
                Valor ({unidade})
              </th>
              <th scope="col">Farol</th>
              <th scope="col">Observação</th>
            </tr>
          </thead>
          <tbody>
            {valores.map((v) => {
              const ano = v.periodo.slice(0, 4);
              const url = relatorio(v.periodo);
              return (
                <tr key={v.periodo}>
                  <th scope="row">{ano}</th>
                  <td className="numeric">
                    {formatarValor({
                      valor: v.valor,
                      situacao: v.situacao,
                      casas_decimais: casasDecimais,
                    })}
                  </td>
                  <td>
                    <SeloFarol farol={v.farol} />
                  </td>
                  <td>
                    {v.observacao?.split(". Grupo de comparação")[0] ?? ""}
                    {url && (
                      <>
                        {" "}
                        (
                        <a href={url} target="_blank" rel="noreferrer">
                          relatório metodológico {ano}
                          <span className="sr-only"> (abre em nova aba)</span>
                        </a>
                        )
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {valores[0] && (
        <p className="chart-note">
          <CitacaoIps edicoes={valores.map((v) => v.periodo.slice(0, 4)).join(", ")} /> Atualizado
          em {formatarData(valores[0].atualizado_em)}.
        </p>
      )}
      <LegendaFarol />
    </section>
  );
}
