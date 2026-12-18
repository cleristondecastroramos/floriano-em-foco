import {
  Link,
  createFileRoute,
  notFound,
  redirect,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";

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
  indicadorQueryOptions,
  ipsQueryOptions,
  valoresNoMunicipioQueryOptions,
} from "@/lib/indicadores";
import { substitutoDe } from "@/lib/caminhos-antigos";
import { CODIGO_FONTE_IPS } from "@/lib/ips";
import { SELOS_DE_LIMITACAO, citacaoDoValor } from "@/lib/mapbiomas";
import { periodosSemDado, pontosComValor } from "@/lib/serie";
import { metaDaPagina } from "@/lib/site";
import { MINIMOS_LEGAIS, subtituloDoGrafico, tituloCalculado } from "@/lib/titulos";

export const Route = createFileRoute("/indicadores/$codigo")({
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
  const { data } = useSuspenseQuery(indicadorQueryOptions(codigo));
  const valoresNoMunicipio = useQuery(valoresNoMunicipioQueryOptions());
  const noMunicipio = (valoresNoMunicipio.data ?? []).filter(
    (v) => v.indicador_codigo === codigo && !v.exemplo,
  );
  const indicador = data.indicador;
  if (!indicador) return null;

  const { serie } = data;
  const periodo = formatarPeriodo(indicador.periodo, indicador.granularidade);
  const quantidade = pontosComValor(serie).length;
  const lacunas = periodosSemDado(serie, indicador.granularidade);
  const voltarPara = indicador.eixo === "contexto" ? undefined : indicador.eixo;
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
  const titulo = tituloCalculado(contextoDoTitulo, minimo);
  const subtitulo = subtituloDoGrafico(contextoDoTitulo);
  const limitacaoEmDestaque = SELOS_DE_LIMITACAO[indicador.indicador_codigo];
  // Citação exigida pela fonte (ex.: MapBiomas), com a coleção e a data de acesso do valor recente.
  const citacao = citacaoDoValor(indicador.fonte_codigo, serie.at(-1)?.observacao);

  return (
    <main id="conteudo" tabIndex={-1} className="page">
      {doIps ? (
        <Link to="/ips" className="back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          Voltar ao Índice de Progresso Social
        </Link>
      ) : (
        <Link to="/" search={voltarPara ? { eixo: voltarPara } : {}} className="back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          Voltar aos indicadores
        </Link>
      )}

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

      <section aria-labelledby="como-ler" className="reading">
        <h2 id="como-ler">Como ler</h2>
        <p>{indicador.como_ler}</p>
        <h2>Limitações</h2>
        <p>{indicador.limitacoes}</p>
        {citacao && (
          <>
            <h2>Como citar</h2>
            <p>
              Citação exigida pela fonte: <cite className="citacao">{citacao}</cite>
            </p>
          </>
        )}
        <p>
          Termos desconhecidos? Veja o <Link to="/glossario">glossário</Link>. Sobre as fontes e
          licenças, veja <Link to="/fontes">Sobre os dados</Link>.
        </p>
      </section>
    </main>
  );
}
