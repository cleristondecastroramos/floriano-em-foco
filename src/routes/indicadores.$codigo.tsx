import {
  Link,
  createFileRoute,
  notFound,
  redirect,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";

import { BotaoCsv } from "@/components/botao-csv";
import { EstadoCarregando, EstadoErro } from "@/components/estados";
import { GraficoSerie } from "@/components/grafico-serie";
import { SeloAtualizacao, SeloFonte, SeloLimitacao, Selos } from "@/components/selos";
import { SeloTema } from "@/components/tema";
import { TabelaNoMunicipio } from "@/components/tabela-no-municipio";
import { TabelaSerie } from "@/components/tabela-serie";
import { TabelaEdicoesIps } from "@/features/ips/tabela-edicoes";
import {
  formatarPeriodo,
  formatarValor,
  comUnidade,
  unidadeColada,
  formatarData,
  indicadorQueryOptions,
  ipsQueryOptions,
  nomeDoEixo,
  valoresNoMunicipioQueryOptions,
} from "@/lib/indicadores";
import { substitutoDe } from "@/lib/caminhos-antigos";
import { CODIGO_FONTE_IPS } from "@/lib/ips";
import { SELOS_DE_LIMITACAO, citacaoDoValor } from "@/lib/mapbiomas";
import {
  anosDaSerie,
  citacaoSugerida,
  filtrarPorPeriodo,
  intervaloPedido,
  type Intervalo,
} from "@/lib/pagina-indicador";
import type { FichaDoIndicador as FichaDoIndicadorTipo, IndicadorRecente } from "@/types/banco";
import { periodosSemDado, pontosComValor } from "@/lib/serie";
import { metaDaPagina } from "@/lib/site";
import { MINIMOS_LEGAIS, subtituloDoGrafico, tituloCalculado } from "@/lib/titulos";
import { Trilha } from "@/components/trilha";

export const Route = createFileRoute("/indicadores/$codigo")({
  // Filtro de período na URL (?de=2015&ate=2020), para compartilhar a mesma vista.
  validateSearch: (search: Record<string, unknown>): { de?: number; ate?: number } => {
    const ano = (v: unknown) => {
      const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
      return Number.isInteger(n) && n >= 1900 && n <= 2100 ? n : undefined;
    };
    const de = ano(search["de"]);
    const ate = ano(search["ate"]);
    return { ...(de !== undefined ? { de } : {}), ...(ate !== undefined ? { ate } : {}) };
  },
  // Indicador substituído por outro equivalente: redirecionamento permanente para o novo endereço.
  beforeLoad: ({ params }) => {
    const novo = substitutoDe(params.codigo);
    if (novo) {
      throw redirect({ to: "/indicadores/$codigo", params: { codigo: novo }, statusCode: 301 });
    }
  },
  loader: async ({ context, params }) => {
    // Valores por bairro e por área: carregados junto, mas sem bloquear a página se falharem.
    const [dados] = await Promise.all([
      context.queryClient.ensureQueryData(indicadorQueryOptions(params.codigo)),
      context.queryClient.prefetchQuery(valoresNoMunicipioQueryOptions()),
    ]);
    if (!dados.indicador) throw notFound();
    if (dados.indicador.fonte_codigo === CODIGO_FONTE_IPS) {
      await context.queryClient.ensureQueryData(ipsQueryOptions());
    }
    return { nome: dados.indicador.indicador_nome, descricao: dados.indicador.descricao };
  },
  head: ({ loaderData, params }) =>
    metaDaPagina({
      titulo: loaderData?.nome ?? "Indicador",
      descricao: loaderData?.descricao ?? "Indicador público de Floriano-PI.",
      caminho: `/indicadores/${params.codigo}`,
      tipo: "article",
    }),
  pendingComponent: () => (
    <main id="conteudo" tabIndex={-1}>
      <EstadoCarregando mensagem="Carregando indicador…" />
    </main>
  ),
  errorComponent: ErroIndicador,
  component: PaginaIndicador,
});

function ErroIndicador({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main id="conteudo" tabIndex={-1}>
      <EstadoErro
        titulo="Não foi possível carregar o indicador"
        aoTentarNovamente={() => {
          void router.invalidate();
          reset();
        }}
      />
    </main>
  );
}

function PaginaIndicador() {
  const { codigo } = Route.useParams();
  const busca = Route.useSearch();
  const { data } = useSuspenseQuery(indicadorQueryOptions(codigo));
  const valoresNoMunicipio = useQuery(valoresNoMunicipioQueryOptions());
  const noMunicipio = (valoresNoMunicipio.data ?? []).filter(
    (v) => v.indicador_codigo === codigo && !v.exemplo,
  );
  const indicador = data.indicador;
  if (!indicador) return null;

  const { serie: serieCompleta, ficha } = data;
  const anos = anosDaSerie(serieCompleta);
  const intervalo = intervaloPedido(anos, busca.de, busca.ate);
  const serie = filtrarPorPeriodo(serieCompleta, intervalo);
  const periodo = formatarPeriodo(indicador.periodo, indicador.granularidade);
  const quantidade = pontosComValor(serie).length;
  const lacunas = periodosSemDado(serie, indicador.granularidade);
  const doIps = indicador.fonte_codigo === CODIGO_FONTE_IPS;
  const tituloSerie = `${indicador.indicador_nome} em Floriano, ${
    { mensal: "por mês", anual: "por ano", bienal: "a cada dois anos" }[indicador.granularidade]
  }`;
  const minimo = MINIMOS_LEGAIS[indicador.indicador_codigo];
  const contextoDoTitulo = {
    serie,
    granularidade: indicador.granularidade,
    casasDecimais: indicador.casas_decimais,
    unidade: indicador.unidade,
  };
  // Com o período filtrado, o título calculado falaria do recorte como se fosse a série toda
  // ("a série começa em…"); fica o título descritivo.
  const titulo = intervalo ? null : tituloCalculado(contextoDoTitulo, minimo);
  const subtitulo = subtituloDoGrafico(contextoDoTitulo);
  const limitacaoEmDestaque = SELOS_DE_LIMITACAO[indicador.indicador_codigo];
  // Citação exigida pela fonte (ex.: MapBiomas), com a coleção e a data de acesso do valor recente.
  const citacao = citacaoDoValor(indicador.fonte_codigo, serieCompleta.at(-1)?.observacao);

  return (
    <main id="conteudo" tabIndex={-1} className="page">
      <Trilha
        passos={[
          { rotulo: "Início", to: "/" },
          doIps
            ? { rotulo: "Índice de Progresso Social", to: "/ips" }
            : { rotulo: nomeDoEixo(indicador.eixo), eixo: indicador.eixo },
          { rotulo: indicador.indicador_nome },
        ]}
      />

      <header className="page-header">
        <p className="eyebrow">
          <SeloTema eixo={indicador.eixo} />
        </p>
        <h1 className="page-title">{indicador.indicador_nome}</h1>
        <p className="page-description">{indicador.descricao}</p>
      </header>

      <section className="highlight" aria-labelledby="valor-recente">
        <h2 id="valor-recente" className="sr-only">
          Valor mais recente
        </h2>
        <p className="highlight-label">
          Valor mais recente <span className="sr-only">(período de referência: {periodo})</span>
          <span className="year" aria-hidden="true">
            {periodo}
          </span>
        </p>
        <p className="indicator-value">
          {indicador.situacao === "ok" && unidadeColada(indicador.unidade)
            ? comUnidade(formatarValor(indicador), indicador.unidade)
            : formatarValor(indicador)}
          {indicador.situacao === "ok" && !unidadeColada(indicador.unidade) && (
            <span>{indicador.unidade}</span>
          )}
        </p>
        <Selos rotulo="Fonte e atualização">
          <SeloFonte
            nome={indicador.fonte_nome}
            url={indicador.fonte_url}
            orgao={indicador.fonte_orgao}
          />
          <SeloAtualizacao data={indicador.atualizado_em} />
          {limitacaoEmDestaque && <SeloLimitacao>{limitacaoEmDestaque}</SeloLimitacao>}
        </Selos>
      </section>

      {doIps ? (
        <TabelaEdicoesIps
          codigo={indicador.indicador_codigo}
          nome={indicador.indicador_nome}
          unidade={indicador.unidade}
          casasDecimais={indicador.casas_decimais}
        />
      ) : (
        <section aria-labelledby="historico">
          <div className="section-heading">
            <h2 id="historico">Série histórica</h2>
            <BotaoCsv indicador={indicador} serie={serie} />
          </div>
          {anos.length > 2 && (
            <FiltroDePeriodo
              codigo={indicador.indicador_codigo}
              anos={anos}
              intervalo={intervalo}
            />
          )}
          {quantidade > 1 ? (
            <>
              <h3 className="grafico-titulo">{titulo?.texto ?? tituloSerie}</h3>
              {subtitulo && <p className="grafico-subtitulo">{subtitulo}</p>}
              <GraficoSerie
                serie={serie}
                granularidade={indicador.granularidade}
                casasDecimais={indicador.casas_decimais}
                unidade={indicador.unidade}
                titulo={tituloSerie}
                referencia={minimo && { valor: minimo.valor, rotulo: minimo.rotulo }}
              />
              {lacunas > 0 && (
                <p className="chart-note">
                  A linha é interrompida em {lacunas} {lacunas === 1 ? "período" : "períodos"} sem
                  dado publicado pela fonte.
                </p>
              )}
            </>
          ) : (
            <p className="chart-note">
              Por enquanto há só um valor publicado ({periodo}). O gráfico aparece quando a série
              tiver mais períodos.
            </p>
          )}
          <details className="table-details" open={serie.length <= 12}>
            <summary>
              {serie.length === 1
                ? "Ver o valor em tabela"
                : `Ver os ${serie.length} valores em tabela`}
            </summary>
            <TabelaSerie
              serie={serie}
              granularidade={indicador.granularidade}
              casasDecimais={indicador.casas_decimais}
              unidade={indicador.unidade}
              titulo={tituloSerie}
            />
          </details>
        </section>
      )}

      {noMunicipio.length > 0 && (
        <TabelaNoMunicipio
          codigo={indicador.indicador_codigo}
          nome={indicador.indicador_nome}
          valores={noMunicipio}
        />
      )}

      {!doIps && (
        <section aria-labelledby="comparacao" className="reading">
          <h2 id="comparacao">Comparação</h2>
          <p>
            {noMunicipio.length > 0
              ? "Os valores por área dentro de Floriano estão na tabela acima. "
              : ""}
            Este painel ainda não tem os valores do Piauí, do Brasil ou de municípios de referência
            para este indicador.{" "}
            <Link to="/comparar" search={{ indicadores: indicador.indicador_codigo }}>
              Comparar com outro indicador de Floriano
            </Link>
            .
          </p>
        </section>
      )}

      {ficha && <FichaDoIndicador indicador={indicador} ficha={ficha} />}

      <section aria-labelledby="como-ler" className="reading">
        <h2 id="como-ler">Como ler</h2>
        <p>{indicador.como_ler}</p>
        <h2>Limitações</h2>
        <p>{indicador.limitacoes}</p>
        {citacao ? (
          <>
            <h2>Como citar</h2>
            <p>
              Citação exigida pela fonte: <cite className="citacao">{citacao}</cite>
            </p>
          </>
        ) : (
          !doIps && (
            <>
              <h2>Como citar</h2>
              <p>
                Citação sugerida: <cite className="citacao">{citacaoSugerida(indicador)}</cite>
              </p>
            </>
          )
        )}
        <p>
          Termos desconhecidos? Veja o <Link to="/glossario">glossário</Link>. Sobre as fontes e
          licenças, veja <Link to="/fontes">Sobre os dados</Link>.
        </p>
      </section>
    </main>
  );
}

/** Escolha do período: dois anos; muda a URL, e sem JavaScript o formulário envia ?de=&ate=. */
function FiltroDePeriodo({
  codigo,
  anos,
  intervalo,
}: {
  codigo: string;
  anos: number[];
  intervalo: Intervalo | null;
}) {
  const navigate = Route.useNavigate();
  const de = intervalo?.de ?? anos[0]!;
  const ate = intervalo?.ate ?? anos.at(-1)!;
  const mudar = (novoDe: number, novoAte: number) => {
    const ok = intervaloPedido(anos, novoDe, novoAte);
    void navigate({
      to: "/indicadores/$codigo",
      params: { codigo },
      search: ok ? { de: ok.de, ate: ok.ate } : {},
      replace: true,
      resetScroll: false,
    });
  };
  return (
    <form className="filtro-periodo" method="get" onSubmit={(e) => e.preventDefault()}>
      <fieldset>
        <legend>Período</legend>
        <label>
          De
          <select name="de" value={de} onChange={(e) => mudar(Number(e.target.value), ate)}>
            {anos.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>
        <label>
          até
          <select name="ate" value={ate} onChange={(e) => mudar(de, Number(e.target.value))}>
            {anos.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>
        <noscript>
          <button type="submit">Aplicar</button>
        </noscript>
        {intervalo && (
          <Link
            to="/indicadores/$codigo"
            params={{ codigo }}
            search={{}}
            replace
            resetScroll={false}
          >
            Ver a série inteira
          </Link>
        )}
      </fieldset>
      <p className="filtro-situacao" role="status">
        {intervalo
          ? `Mostrando de ${intervalo.de} a ${intervalo.ate}. O gráfico, a tabela e o CSV seguem este período.`
          : ""}
      </p>
    </form>
  );
}

/** Ficha técnica: fórmula, unidade, território, periodicidade, fonte, licença e atualização. */
function FichaDoIndicador({
  indicador,
  ficha,
}: {
  indicador: IndicadorRecente;
  ficha: FichaDoIndicadorTipo;
}) {
  return (
    <section aria-labelledby="ficha" className="reading">
      <h2 id="ficha">Ficha do indicador</h2>
      <dl className="ficha">
        <div>
          <dt>Fórmula</dt>
          <dd>{ficha.formula || "Valor publicado pela fonte, sem cálculo neste painel."}</dd>
        </div>
        <div>
          <dt>Unidade</dt>
          <dd>{indicador.unidade}</dd>
        </div>
        <div>
          <dt>Território</dt>
          <dd>
            {indicador.territorio_nome} (código IBGE {indicador.territorio_codigo})
          </dd>
        </div>
        <div>
          <dt>Periodicidade na fonte</dt>
          <dd>{ficha.periodicidade}</dd>
        </div>
        <div>
          <dt>Fonte</dt>
          <dd>
            <a href={indicador.fonte_url} target="_blank" rel="noreferrer">
              {indicador.fonte_nome}
              <span className="sr-only"> (abre em nova aba)</span>
            </a>{" "}
            · {indicador.fonte_orgao}
          </dd>
        </div>
        <div>
          <dt>Licença</dt>
          <dd>{ficha.licenca}</dd>
        </div>
        <div>
          <dt>Atualizado neste site em</dt>
          <dd>
            <time dateTime={indicador.atualizado_em}>{formatarData(indicador.atualizado_em)}</time>
          </dd>
        </div>
      </dl>
    </section>
  );
}
