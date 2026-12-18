import { Link, createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useQueries, useSuspenseQuery } from "@tanstack/react-query";
import { Compass, Info, Map as IconeMapa, Search } from "lucide-react";
import { useState } from "react";

import { CartaoIndicador } from "@/components/cartao-indicador";
import { EstadoCarregando, EstadoErro, EstadoVazio } from "@/components/estados";
import { SeloTema } from "@/components/tema";
import { Trilha } from "@/components/trilha";
import {
  eixos,
  filtrarIndicadores,
  formatarPeriodo,
  formatarValor,
  comUnidade,
  unidadeColada,
  indicadorQueryOptions,
  indicadoresQueryOptions,
  nomeDoEixo,
  temDadosDeExemplo,
  type Eixo,
  type IndicadorRecente,
} from "@/lib/indicadores";
import {
  DESTAQUES,
  buscarIndicadores,
  contarPorEixo,
  destaquesDisponiveis,
  perguntasDisponiveis,
} from "@/lib/inicio";
import { IPS_PUBLICADO } from "@/lib/ips";
import { NOME_DO_SITE, metaDaPagina } from "@/lib/site";
import { ICONES_DOS_EIXOS, estiloDoEixo } from "@/lib/temas";
import { regraVariacao } from "@/lib/titulos";

const descricao =
  "Indicadores de saúde, educação, assistência social, economia, saneamento, meio ambiente, conectividade e participação eleitoral de Floriano-PI.";

const eixoValido = (eixo?: string): Eixo | undefined => eixos.find((e) => e.id === eixo)?.id;

/** Resultados mostrados na busca; os demais pedem um termo mais preciso. */
const LIMITE_DA_BUSCA = 10;

export const Route = createFileRoute("/")({
  // Validação sem zod: este arquivo vai para o navegador e o zod pesaria no pacote.
  validateSearch: (search: Record<string, unknown>): { eixo?: string; busca?: string } => ({
    ...(typeof search["eixo"] === "string" ? { eixo: search["eixo"] } : {}),
    ...(typeof search["busca"] === "string" ? { busca: search["busca"] } : {}),
  }),
  loaderDeps: ({ search }) => ({ eixo: eixoValido(search.eixo) }),
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureQueryData(indicadoresQueryOptions());
    if (deps.eixo) return;
    // Séries dos destaques, para o texto de variação; sem bloquear a página se falharem.
    await Promise.allSettled(
      DESTAQUES.map((d) => context.queryClient.ensureQueryData(indicadorQueryOptions(d.codigo))),
    );
  },
  head: ({ match }) => {
    const eixo = eixoValido(match.search.eixo);
    return eixo
      ? metaDaPagina({
          titulo: `${nomeDoEixo(eixo)} · ${NOME_DO_SITE}`,
          descricao: `Indicadores de ${nomeDoEixo(eixo).toLowerCase()} de Floriano-PI, com fonte, período e data de atualização.`,
          caminho: `/?eixo=${eixo}`,
        })
      : metaDaPagina({ titulo: NOME_DO_SITE, descricao, caminho: "/" });
  },
  pendingComponent: () => (
    <main id="conteudo" tabIndex={-1}>
      <EstadoCarregando mensagem="Carregando indicadores…" />
    </main>
  ),
  errorComponent: ErroIndicadores,
  component: Index,
});

function ErroIndicadores({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main id="conteudo" tabIndex={-1}>
      <EstadoErro
        titulo="Não foi possível carregar os indicadores"
        aoTentarNovamente={() => {
          void router.invalidate();
          reset();
        }}
      />
    </main>
  );
}

function Index() {
  const { data: indicadores } = useSuspenseQuery(indicadoresQueryOptions());
  const { eixo } = Route.useSearch();
  const tema = eixoValido(eixo);
  return tema ? (
    <PaginaDoTema eixo={tema} indicadores={indicadores} />
  ) : (
    <Inicio indicadores={indicadores} />
  );
}

function AvisoDeExemplo({ indicadores }: { indicadores: IndicadorRecente[] }) {
  if (!temDadosDeExemplo(indicadores)) return null;
  return (
    <div className="example-notice" role="note">
      <Info size={18} aria-hidden="true" />
      <p>
        Os indicadores marcados como exemplo são <strong>dados fictícios</strong>, não dados
        oficiais.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Página inicial

function Inicio({ indicadores }: { indicadores: IndicadorRecente[] }) {
  return (
    <main id="conteudo" tabIndex={-1} className="inicio">
      <header className="faixa-inicio">
        <p className="eyebrow">Floriano, Piauí</p>
        <h1 className="faixa-nome">
          <strong>Dados</strong> Públicos Floriano/PI
        </h1>
        <p className="faixa-proposito">
          Os números oficiais de Floriano sobre saúde, educação, assistência social, economia e
          outros temas, cada um com fonte, período de referência e data de atualização.
        </p>
        <Busca indicadores={indicadores} />
      </header>

      <AvisoDeExemplo indicadores={indicadores} />
      <Destaques indicadores={indicadores} />
      <Temas indicadores={indicadores} />
      <Perguntas indicadores={indicadores} />
    </main>
  );
}

function Busca({ indicadores }: { indicadores: IndicadorRecente[] }) {
  const { busca } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [termo, setTermo] = useState(busca ?? "");
  const resultados = buscarIndicadores(indicadores, termo);
  const buscando = termo.trim().length >= 2;

  return (
    <div role="search" className="busca">
      {/* Sem JavaScript, o formulário envia ?busca= e o servidor mostra os resultados. */}
      <form
        action="/"
        method="get"
        onSubmit={(evento) => {
          evento.preventDefault();
          void navigate({ to: "/", search: termo ? { busca: termo } : {}, replace: true });
        }}
      >
        <label htmlFor="busca-indicador">Buscar indicador</label>
        <div className="busca-campo">
          <input
            id="busca-indicador"
            name="busca"
            type="search"
            value={termo}
            onChange={(evento) => setTermo(evento.target.value)}
            placeholder="Ex.: matrículas, Bolsa Família, água"
            autoComplete="off"
            aria-describedby="busca-situacao"
          />
          <button type="submit">
            <Search size={18} aria-hidden="true" />
            Buscar
          </button>
        </div>
      </form>
      <p id="busca-situacao" role="status" className="busca-situacao">
        {buscando
          ? resultados.length === 0
            ? `Nenhum indicador encontrado para “${termo.trim()}”. Tente outra palavra ou veja os temas abaixo.`
            : `${resultados.length} ${resultados.length === 1 ? "indicador encontrado" : "indicadores encontrados"} para “${termo.trim()}”${
                resultados.length > LIMITE_DA_BUSCA
                  ? `; mostrando os ${LIMITE_DA_BUSCA} primeiros`
                  : ""
              }.`
          : ""}
      </p>
      {buscando && resultados.length > 0 && (
        <ul className="busca-resultados">
          {resultados.slice(0, LIMITE_DA_BUSCA).map((i) => (
            <li key={i.indicador_codigo}>
              <Link to="/indicadores/$codigo" params={{ codigo: i.indicador_codigo }}>
                {i.indicador_nome}
              </Link>
              <span>
                {nomeDoEixo(i.eixo)} · {formatarPeriodo(i.periodo, i.granularidade)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function valorComUnidade(i: IndicadorRecente) {
  return unidadeColada(i.unidade)
    ? comUnidade(formatarValor(i), i.unidade)
    : `${formatarValor(i)} ${i.unidade}`;
}

function Destaques({ indicadores }: { indicadores: IndicadorRecente[] }) {
  const destaques = destaquesDisponiveis(indicadores);
  const series = useQueries({
    queries: destaques.map((d) => ({
      ...indicadorQueryOptions(d.indicador_codigo),
      retry: false,
    })),
  });
  if (destaques.length === 0) return null;

  return (
    <section aria-labelledby="destaques" className="destaques">
      <h2 id="destaques">Floriano em números</h2>
      <p className="secao-intro">
        Um número de cada tema, o mais recente publicado pela fonte oficial.
      </p>
      <ul className="destaques-grade">
        {destaques.map((d, n) => {
          const serie = series[n]?.data?.serie;
          const variacao = serie
            ? regraVariacao({
                serie,
                granularidade: d.granularidade,
                casasDecimais: d.casas_decimais,
                unidade: d.unidade,
              })
            : null;
          return (
            <li key={d.indicador_codigo} className="destaque" style={estiloDoEixo(d.eixo)}>
              <SeloTema eixo={d.eixo} />
              <h3>
                <Link to="/indicadores/$codigo" params={{ codigo: d.indicador_codigo }}>
                  {d.indicador_nome}
                </Link>
              </h3>
              <p className="destaque-valor">{valorComUnidade(d)}</p>
              <p className="destaque-variacao">
                {variacao
                  ? variacao.texto
                  : serie
                    ? "Sem valor anterior publicado para comparar."
                    : null}
              </p>
              <dl className="destaque-meta">
                <div>
                  <dt>Período:</dt>
                  <dd>{formatarPeriodo(d.periodo, d.granularidade)}</dd>
                </div>
                <div>
                  <dt>Fonte:</dt>
                  <dd>
                    <a href={d.fonte_url} target="_blank" rel="noreferrer">
                      {d.fonte_orgao}
                      <span className="sr-only"> (abre em nova aba)</span>
                    </a>
                  </dd>
                </div>
              </dl>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Temas({ indicadores }: { indicadores: IndicadorRecente[] }) {
  const contagem = contarPorEixo(indicadores);
  return (
    <section aria-labelledby="temas" className="temas-inicio">
      <h2 id="temas">Temas</h2>
      <ul className="temas-grade">
        {eixos.map((e) => {
          const Icone = ICONES_DOS_EIXOS[e.id];
          const n = contagem[e.id];
          return (
            <li key={e.id} style={estiloDoEixo(e.id)}>
              <Link to="/" search={{ eixo: e.id }} className="tema-cartao">
                <Icone size={22} aria-hidden="true" />
                <span className="tema-nome">{e.nome}</span>
                <span className="tema-contagem">
                  {n} {n === 1 ? "indicador" : "indicadores"}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <ul className="acessos-inicio">
        <li>
          <Link to="/mapa" className="acesso-cartao">
            <IconeMapa size={22} aria-hidden="true" />
            <span className="tema-nome">Mapa por bairro</span>
            <span className="tema-contagem">Censo 2022, bairros e área urbana e rural</span>
          </Link>
        </li>
        {IPS_PUBLICADO && (
          <li>
            <Link to="/ips" className="acesso-cartao">
              <Compass size={22} aria-hidden="true" />
              <span className="tema-nome">Índice de Progresso Social</span>
              <span className="tema-contagem">Qualidade de vida comparada (IPS Brasil)</span>
            </Link>
          </li>
        )}
      </ul>
    </section>
  );
}

function Perguntas({ indicadores }: { indicadores: IndicadorRecente[] }) {
  const perguntas = perguntasDisponiveis(indicadores);
  if (perguntas.length === 0) return null;
  return (
    <section aria-labelledby="perguntas" className="perguntas">
      <h2 id="perguntas">Perguntas que este painel responde</h2>
      <ul>
        {perguntas.map(({ pergunta, indicadores: lista }) => (
          <li key={pergunta}>
            <p className="pergunta">{pergunta}</p>
            <p className="pergunta-resposta">
              Veja:{" "}
              {lista.map((i, n) => (
                <span key={i.indicador_codigo}>
                  {n > 0 && (n === lista.length - 1 ? " e " : ", ")}
                  <Link to="/indicadores/$codigo" params={{ codigo: i.indicador_codigo }}>
                    {i.indicador_nome}
                  </Link>
                </span>
              ))}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------
// Página do tema (/?eixo=)

function PaginaDoTema({ eixo, indicadores }: { eixo: Eixo; indicadores: IndicadorRecente[] }) {
  const doTema = filtrarIndicadores(indicadores, eixo);
  return (
    <main id="conteudo" tabIndex={-1} className="dashboard">
      <Trilha passos={[{ rotulo: "Início", to: "/" }, { rotulo: nomeDoEixo(eixo) }]} />
      <header className="page-header">
        <p className="eyebrow">
          <SeloTema eixo={eixo} />
        </p>
        <h1>{nomeDoEixo(eixo)}</h1>
        <p className="page-description">
          {doTema.length === 1
            ? "1 indicador de Floriano"
            : `${doTema.length} indicadores de Floriano`}
          , cada um com fonte, período de referência e data de atualização.
        </p>
      </header>

      <AvisoDeExemplo indicadores={doTema} />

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
        <section aria-labelledby="indicadores-do-tema">
          <h2 id="indicadores-do-tema" className="sr-only">
            Indicadores
          </h2>
          <div className="indicator-grid">
            {doTema.map((indicador) => (
              <CartaoIndicador key={indicador.indicador_codigo} indicador={indicador} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
