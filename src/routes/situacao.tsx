import { Link, createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Clock, XCircle } from "lucide-react";

import { EstadoCarregando, EstadoErro, EstadoVazio } from "@/components/estados";
import {
  fontesQueryOptions,
  formatarData,
  formatarPeriodo,
  indicadoresQueryOptions,
  nomeDoEixo,
} from "@/lib/indicadores";
import { metaDaPagina } from "@/lib/site";
import { avaliarSituacao, rotinas, textoDaSituacao, type Situacao } from "@/lib/situacao";
import { Trilha } from "@/components/trilha";

const descricao =
  "Quando cada fonte foi atualizada neste site, se a atualização está em dia e qual é o período mais recente de cada indicador.";

export const Route = createFileRoute("/situacao")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(fontesQueryOptions()),
      context.queryClient.ensureQueryData(indicadoresQueryOptions()),
    ]),
  head: () => metaDaPagina({ titulo: "Situação dos dados", descricao, caminho: "/situacao" }),
  pendingComponent: () => (
    <main id="conteudo" tabIndex={-1}>
      <EstadoCarregando mensagem="Carregando a situação dos dados…" />
    </main>
  ),
  errorComponent: ErroSituacao,
  component: SituacaoDosDados,
});

function ErroSituacao({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main id="conteudo" tabIndex={-1}>
      <EstadoErro
        titulo="Não foi possível carregar a situação dos dados"
        aoTentarNovamente={() => {
          void router.invalidate();
          reset();
        }}
      />
    </main>
  );
}

const icones: Record<Situacao, typeof CheckCircle2> = {
  em_dia: CheckCircle2,
  atrasada: Clock,
  falhou: XCircle,
  nunca_carregada: AlertTriangle,
};

function SeloSituacao({ situacao }: { situacao: Situacao }) {
  const Icone = icones[situacao];
  return (
    <span className={`status-badge status-${situacao}`}>
      <Icone size={16} aria-hidden="true" />
      {textoDaSituacao[situacao]}
    </span>
  );
}

function SituacaoDosDados() {
  const { data: fontes } = useSuspenseQuery(fontesQueryOptions());
  const { data: indicadores } = useSuspenseQuery(indicadoresQueryOptions());
  const agora = new Date();
  const nomes = new Map(fontes.map((f) => [f.codigo, f.nome]));
  const publicados = indicadores
    .filter((i) => !i.exemplo)
    .sort(
      (a, b) =>
        a.eixo.localeCompare(b.eixo) ||
        a.ordem - b.ordem ||
        a.indicador_nome.localeCompare(b.indicador_nome, "pt-BR"),
    );

  return (
    <main id="conteudo" tabIndex={-1} className="page">
      <Trilha passos={[{ rotulo: "Início", to: "/" }, { rotulo: "Situação dos dados" }]} />
      <header className="page-header">
        <p className="eyebrow">FLORIANO EM FOCO</p>
        <h1 className="page-title">Situação dos dados</h1>
        <p className="page-description">{descricao}</p>
      </header>

      <section aria-labelledby="fontes-situacao">
        <h2 id="fontes-situacao" className="section-title">
          Atualização das fontes
        </h2>
        {fontes.length === 0 ? (
          <EstadoVazio titulo="Nenhuma fonte publicada ainda" />
        ) : (
          <div
            className="table-wrapper table-wrapper-plain"
            role="region"
            aria-label="Atualização das fontes"
            tabIndex={0}
          >
            <table className="data-table">
              <caption className="sr-only">Situação da atualização de cada fonte</caption>
              <thead>
                <tr>
                  <th scope="col">Fonte</th>
                  <th scope="col">Como é atualizada</th>
                  <th scope="col">Última atualização</th>
                  <th scope="col">Situação</th>
                </tr>
              </thead>
              <tbody>
                {fontes.map((f) => (
                  <tr key={f.codigo}>
                    <th scope="row">{f.nome}</th>
                    <td>{rotinas[f.codigo]?.como ?? f.periodicidade}</td>
                    <td>
                      {f.ultima_carga_em ? (
                        <time dateTime={f.ultima_carga_em}>{formatarData(f.ultima_carga_em)}</time>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      <SeloSituacao situacao={avaliarSituacao(f, agora)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="chart-note">
          "Última atualização" é o dia em que os números foram conferidos na fonte e gravados aqui.
          Quando a fonte não publica nada novo, os números continuam os mesmos.
        </p>
      </section>

      <section aria-labelledby="periodos">
        <h2 id="periodos" className="section-title">
          Período mais recente de cada indicador
        </h2>
        <div
          className="table-wrapper table-wrapper-plain"
          role="region"
          aria-label="Período mais recente de cada indicador"
          tabIndex={0}
        >
          <table className="data-table">
            <caption className="sr-only">Período mais recente publicado de cada indicador</caption>
            <thead>
              <tr>
                <th scope="col">Indicador</th>
                <th scope="col">Eixo</th>
                <th scope="col">Período</th>
                <th scope="col">Fonte</th>
              </tr>
            </thead>
            <tbody>
              {publicados.map((i) => (
                <tr key={i.indicador_codigo}>
                  <th scope="row">
                    <Link
                      to="/indicadores/$codigo"
                      params={{ codigo: i.indicador_codigo }}
                      className="table-link"
                    >
                      {i.indicador_nome}
                    </Link>
                  </th>
                  <td>{nomeDoEixo(i.eixo)}</td>
                  <td>{formatarPeriodo(i.periodo, i.granularidade)}</td>
                  <td>{nomes.get(i.fonte_codigo) ?? i.fonte_nome}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
