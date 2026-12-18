import {
  Link,
  createFileRoute,
  notFound,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useQueries, useSuspenseQuery } from "@tanstack/react-query";
import { Compass, Info } from "lucide-react";

import { CartaoDestaque } from "@/components/destaque";
import { CartaoIndicador } from "@/components/cartao-indicador";
import { EstadoCarregando, EstadoErro, EstadoVazio } from "@/components/estados";
import { SeloTema } from "@/components/tema";
import { Trilha } from "@/components/trilha";
import {
  filtrarIndicadores,
  indicadorQueryOptions,
  indicadoresQueryOptions,
  nomeDoEixo,
  temDadosDeExemplo,
} from "@/lib/indicadores";
import { IPS_PUBLICADO } from "@/lib/ips";
import { metaDaPagina } from "@/lib/site";
import {
  RESUMOS_DOS_EIXOS,
  eixoDoSlug,
  principaisDoTema,
  resumoCalculado,
  slugDoEixo,
} from "@/lib/temas";

export const Route = createFileRoute("/temas/$tema")({
  beforeLoad: ({ params }) => {
    const eixo = eixoDoSlug(params.tema);
    if (!eixo || slugDoEixo(eixo) !== params.tema) throw notFound();
    return { eixo };
  },
  loader: async ({ context }) => {
    const indicadores = await context.queryClient.ensureQueryData(indicadoresQueryOptions());
    const doTema = filtrarIndicadores(indicadores, context.eixo);
    // Séries dos principais, para a variação; sem bloquear a página se falharem.
    await Promise.allSettled(
      principaisDoTema(context.eixo, doTema).map((i) =>
        context.queryClient.ensureQueryData(indicadorQueryOptions(i.indicador_codigo)),
      ),
    );
    return { eixo: context.eixo };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const nome = nomeDoEixo(loaderData.eixo);
    return metaDaPagina({
      titulo: nome,
      descricao: RESUMOS_DOS_EIXOS[loaderData.eixo],
      caminho: `/temas/${slugDoEixo(loaderData.eixo)}`,
    });
  },
  pendingComponent: () => (
    <main id="conteudo" tabIndex={-1}>
      <EstadoCarregando mensagem="Carregando o tema…" />
    </main>
  ),
  errorComponent: ErroDoTema,
  component: PaginaDoTema,
});

function ErroDoTema({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main id="conteudo" tabIndex={-1}>
      <EstadoErro
        titulo="Não foi possível carregar o tema"
        aoTentarNovamente={() => {
          void router.invalidate();
          reset();
        }}
      />
    </main>
  );
}

function PaginaDoTema() {
  const { eixo } = Route.useLoaderData();
  const { data: indicadores } = useSuspenseQuery(indicadoresQueryOptions());
  const doTema = filtrarIndicadores(indicadores, eixo);
  const principais = principaisDoTema(eixo, doTema);
  const outros = doTema.filter((i) => !principais.includes(i));
  const series = useQueries({
    queries: principais.map((i) => ({
      ...indicadorQueryOptions(i.indicador_codigo),
      retry: false,
    })),
  });
  const resumo = resumoCalculado(doTema);

  return (
    <main id="conteudo" tabIndex={-1} className="dashboard">
      <Trilha passos={[{ rotulo: "Início", to: "/" }, { rotulo: nomeDoEixo(eixo) }]} />
      <header className="page-header">
        <p className="eyebrow">
          <SeloTema eixo={eixo} />
        </p>
        <h1>{nomeDoEixo(eixo)}</h1>
        <p className="page-description">{RESUMOS_DOS_EIXOS[eixo]}</p>
        {resumo && <p className="tema-resumo-calculado">{resumo}</p>}
      </header>

      {temDadosDeExemplo(doTema) && (
        <div className="example-notice" role="note">
          <Info size={18} aria-hidden="true" />
          <p>
            Os indicadores marcados como exemplo são <strong>dados fictícios</strong>, não dados
            oficiais.
          </p>
        </div>
      )}

      {eixo === "contexto" && IPS_PUBLICADO && (
        <p className="context-strip">
          <Compass size={16} aria-hidden="true" /> Qualidade de vida comparada com outros
          municípios: <Link to="/ips">ver o Índice de Progresso Social (IPS Brasil)</Link>
        </p>
      )}

      {doTema.length === 0 ? (
        <EstadoVazio titulo="Ainda não há dados publicados para este tema">
          Os dados oficiais estão sendo preparados.
        </EstadoVazio>
      ) : (
        <>
          {principais.length > 0 && (
            <section aria-labelledby="principais" className="tema-secao">
              <h2 id="principais" className="section-title">
                Principais indicadores
              </h2>
              <ul className="destaques-grade">
                {principais.map((i, n) => (
                  <CartaoDestaque
                    key={i.indicador_codigo}
                    indicador={i}
                    serie={series[n]?.data?.serie}
                    comTema={false}
                  />
                ))}
              </ul>
            </section>
          )}
          {outros.length > 0 && (
            <section aria-labelledby="outros" className="tema-secao">
              <h2 id="outros" className="section-title">
                {principais.length > 0 ? "Outros indicadores" : "Indicadores"}
              </h2>
              <div className="indicator-grid">
                {outros.map((indicador) => (
                  <CartaoIndicador key={indicador.indicador_codigo} indicador={indicador} />
                ))}
              </div>
            </section>
          )}
          <p className="tema-comparar">
            <Link
              to="/comparar"
              search={{
                indicadores: principais
                  .slice(0, 2)
                  .map((i) => i.indicador_codigo)
                  .join(","),
              }}
            >
              Comparar indicadores deste tema
            </Link>
          </p>
        </>
      )}
    </main>
  );
}
