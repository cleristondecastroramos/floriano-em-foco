import { Link, createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useQuery, useSuspenseQueries, useSuspenseQuery } from "@tanstack/react-query";
import { X } from "lucide-react";

import { EstadoCarregando, EstadoErro, EstadoVazio } from "@/components/estados";
import { GraficoSerie } from "@/components/grafico-serie";
import { SeloTema } from "@/components/tema";
import { Button } from "@/components/ui/button";
import { Trilha } from "@/components/trilha";
import {
  MAXIMO_COMPARADOS,
  codigosPedidos,
  parametroIndicadores,
  tabelaConjunta,
  tabelaPorArea,
} from "@/lib/comparar";
import {
  eixos,
  formatarPeriodo,
  formatarValor,
  indicadorQueryOptions,
  indicadoresQueryOptions,
  valoresNoMunicipioQueryOptions,
  type IndicadorRecente,
  type ValorSerie,
} from "@/lib/indicadores";
import { pontosComValor } from "@/lib/serie";
import { metaDaPagina } from "@/lib/site";
import { estiloDoEixo } from "@/lib/temas";
import { subtituloDoGrafico } from "@/lib/titulos";

type Busca = { indicadores?: string; adicionar?: string };

const texto = (v: unknown) => (typeof v === "string" ? v : undefined);

export const Route = createFileRoute("/comparar")({
  // Escolha na URL (?indicadores=a,b), para compartilhar a mesma comparação.
  validateSearch: (search: Record<string, unknown>): Busca => {
    const indicadores = parametroIndicadores(
      codigosPedidos(texto(search["indicadores"]), texto(search["adicionar"])),
    );
    return indicadores ? { indicadores } : {};
  },
  loaderDeps: ({ search }) => ({ codigos: codigosPedidos(search.indicadores) }),
  loader: async ({ context, deps }) => {
    const todos = await context.queryClient.ensureQueryData(indicadoresQueryOptions());
    const existentes = new Set(todos.map((i) => i.indicador_codigo));
    await Promise.all([
      ...deps.codigos
        .filter((c) => existentes.has(c))
        .map((c) => context.queryClient.ensureQueryData(indicadorQueryOptions(c))),
      context.queryClient.prefetchQuery(valoresNoMunicipioQueryOptions()),
    ]);
  },
  head: () =>
    metaDaPagina({
      titulo: "Comparar indicadores",
      descricao:
        "Compare até quatro indicadores de Floriano-PI lado a lado, com as séries históricas e os valores por área.",
      caminho: "/comparar",
    }),
  pendingComponent: () => (
    <main id="conteudo" tabIndex={-1}>
      <EstadoCarregando mensagem="Carregando a comparação…" />
    </main>
  ),
  errorComponent: ErroDaComparacao,
  component: PaginaComparar,
});

function ErroDaComparacao({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main id="conteudo" tabIndex={-1}>
      <EstadoErro
        titulo="Não foi possível carregar a comparação"
        aoTentarNovamente={() => {
          void router.invalidate();
          reset();
        }}
      />
    </main>
  );
}

const valorFormatado = (
  i: IndicadorRecente,
  v: Pick<ValorSerie, "valor" | "situacao"> | undefined,
) =>
  v
    ? formatarValor({ valor: v.valor, situacao: v.situacao, casas_decimais: i.casas_decimais })
    : "sem dado";

function PaginaComparar() {
  const busca = Route.useSearch();
  const { data: todos } = useSuspenseQuery(indicadoresQueryOptions());
  const publicados = todos.filter((i) => !i.exemplo);
  const pedidos = codigosPedidos(busca.indicadores);
  const escolhidos = pedidos.flatMap((c) => {
    const i = publicados.find((x) => x.indicador_codigo === c);
    return i ? [i] : [];
  });
  const ignorados = pedidos.length - escolhidos.length;
  const series = useSuspenseQueries({
    queries: escolhidos.map((i) => indicadorQueryOptions(i.indicador_codigo)),
  }).map((r) => r.data.serie);
  const noMunicipio = useQuery(valoresNoMunicipioQueryOptions());
  const porArea = tabelaPorArea(
    escolhidos.map((i) => i.indicador_codigo),
    (noMunicipio.data ?? []).filter((v) => !v.exemplo),
  );
  const conjunta = escolhidos.length > 1 ? tabelaConjunta(escolhidos, series) : null;
  const codigos = escolhidos.map((i) => i.indicador_codigo);

  return (
    <main id="conteudo" tabIndex={-1} className="page">
      <Trilha passos={[{ rotulo: "Início", to: "/" }, { rotulo: "Comparar indicadores" }]} />
      <header className="page-header">
        <h1>Comparar indicadores</h1>
        <p className="page-description">
          Escolha até {MAXIMO_COMPARADOS} indicadores de Floriano para ver as séries lado a lado.
          Cada gráfico tem a sua própria escala e unidade: compare a evolução de cada um, não a
          altura das linhas entre gráficos. O endereço desta página guarda a escolha, para
          compartilhar.
        </p>
      </header>

      <Escolha publicados={publicados} codigos={codigos} />

      {ignorados > 0 && (
        <p className="chart-note" role="note">
          {ignorados === 1
            ? "Um indicador do endereço não existe ou não tem dados publicados e foi ignorado."
            : `${ignorados} indicadores do endereço não existem ou não têm dados publicados e foram ignorados.`}
        </p>
      )}

      {escolhidos.length === 0 ? (
        <EstadoVazio titulo="Nenhum indicador escolhido">
          Escolha um indicador na lista acima para começar.
        </EstadoVazio>
      ) : (
        <>
          <section aria-labelledby="series" className="comparar-secao">
            <h2 id="series" className="section-title">
              Séries históricas
            </h2>
            <ul className="comparar-grade">
              {escolhidos.map((i, n) => {
                const serie = series[n] ?? [];
                const titulo = `${i.indicador_nome} em Floriano`;
                const contexto = {
                  serie,
                  granularidade: i.granularidade,
                  casasDecimais: i.casas_decimais,
                  unidade: i.unidade,
                };
                return (
                  <li
                    key={i.indicador_codigo}
                    className="comparar-item"
                    style={estiloDoEixo(i.eixo)}
                  >
                    <SeloTema eixo={i.eixo} />
                    <h3>
                      <Link to="/indicadores/$codigo" params={{ codigo: i.indicador_codigo }}>
                        {i.indicador_nome}
                      </Link>
                    </h3>
                    <p className="grafico-subtitulo">{subtituloDoGrafico(contexto)}</p>
                    {pontosComValor(serie).length > 1 ? (
                      <GraficoSerie
                        serie={serie}
                        granularidade={i.granularidade}
                        casasDecimais={i.casas_decimais}
                        unidade={i.unidade}
                        titulo={titulo}
                      />
                    ) : (
                      <p className="chart-note">
                        Só um valor publicado: {valorFormatado(i, serie.at(-1))} (
                        {formatarPeriodo(i.periodo, i.granularidade)}).
                      </p>
                    )}
                    <p className="comparar-fonte">
                      Fonte:{" "}
                      <a href={i.fonte_url} target="_blank" rel="noreferrer">
                        {i.fonte_orgao}
                        <span className="sr-only"> (abre em nova aba)</span>
                      </a>
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>

          {escolhidos.length > 1 && (
            <section aria-labelledby="tabela-conjunta" className="comparar-secao">
              <h2 id="tabela-conjunta" className="section-title">
                Valores por período
              </h2>
              {conjunta ? (
                <div
                  className="table-wrapper"
                  role="region"
                  aria-label="Valores dos indicadores escolhidos, por período"
                  tabIndex={0}
                >
                  <table className="data-table">
                    <caption>Valores dos indicadores escolhidos, por período</caption>
                    <thead>
                      <tr>
                        <th scope="col">Período</th>
                        {escolhidos.map((i) => (
                          <th key={i.indicador_codigo} scope="col" className="numeric">
                            {i.indicador_nome} ({i.unidade})
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {conjunta.map((linha) => (
                        <tr key={linha.periodo}>
                          <th scope="row">
                            {formatarPeriodo(linha.periodo, escolhidos[0]!.granularidade)}
                          </th>
                          {linha.valores.map((v, n) => (
                            <td key={codigos[n]} className="numeric">
                              {valorFormatado(escolhidos[n]!, v)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="chart-note">
                  Os indicadores escolhidos são publicados em períodos diferentes (por mês, por ano
                  ou a cada dois anos), então os valores não se alinham numa tabela só. Veja a
                  tabela completa na página de cada indicador.
                </p>
              )}
            </section>
          )}

          {porArea.linhas.length > 0 && (
            <section aria-labelledby="por-area" className="comparar-secao">
              <h2 id="por-area" className="section-title">
                Por área dentro de Floriano
              </h2>
              <p className="secao-intro">
                Valor mais recente de cada indicador que tem números por área urbana e rural ou por
                bairro (Censo 2022 e outras fontes). Indicadores sem esse detalhe não aparecem aqui.
              </p>
              <div
                className="table-wrapper"
                role="region"
                aria-label="Valores mais recentes por área"
                tabIndex={0}
              >
                <table className="data-table">
                  <caption>Valores mais recentes por área</caption>
                  <thead>
                    <tr>
                      <th scope="col">Área</th>
                      {porArea.codigos.map((c) => {
                        const i = escolhidos.find((x) => x.indicador_codigo === c)!;
                        const periodo = porArea.linhas
                          .map((l) => l.valores[porArea.codigos.indexOf(c)])
                          .find(Boolean)?.periodo;
                        return (
                          <th key={c} scope="col" className="numeric">
                            {i.indicador_nome} ({i.unidade}
                            {periodo ? `, ${formatarPeriodo(periodo, i.granularidade)}` : ""})
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {porArea.linhas.map((linha) => (
                      <tr key={linha.territorio_codigo}>
                        <th scope="row">{linha.territorio_nome}</th>
                        {linha.valores.map((v, n) => {
                          const i = escolhidos.find(
                            (x) => x.indicador_codigo === porArea.codigos[n],
                          )!;
                          return (
                            <td key={porArea.codigos[n]} className="numeric">
                              {valorFormatado(i, v)}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p>
                <Link to="/mapa">Ver no mapa</Link>
              </p>
            </section>
          )}
        </>
      )}
    </main>
  );
}

/**
 * Escolha dos indicadores. Sem JavaScript, o formulário envia ?indicadores=…&adicionar=…, e a
 * validação da URL junta os dois.
 */
function Escolha({ publicados, codigos }: { publicados: IndicadorRecente[]; codigos: string[] }) {
  const navigate = Route.useNavigate();
  const router = useRouter();
  // Lista atual lida da URL mais recente: enquanto a página carrega a série recém-escolhida, as
  // props ainda trazem a lista anterior, e um segundo clique rápido a perderia.
  const atuais = () => {
    const pedido = router.latestLocation.search as { indicadores?: unknown };
    return codigosPedidos(typeof pedido.indicadores === "string" ? pedido.indicadores : undefined);
  };
  const cheio = codigos.length >= MAXIMO_COMPARADOS;
  const ir = (lista: string[]) => {
    const indicadores = parametroIndicadores(lista);
    void navigate({
      to: "/comparar",
      search: indicadores ? { indicadores } : {},
      resetScroll: false,
    });
  };
  return (
    <section aria-labelledby="escolha" className="comparar-escolha">
      <h2 id="escolha" className="section-title">
        Indicadores escolhidos
      </h2>
      {codigos.length > 0 && (
        <ul className="comparar-escolhidos">
          {codigos.map((c) => {
            const i = publicados.find((x) => x.indicador_codigo === c)!;
            return (
              <li key={c} style={estiloDoEixo(i.eixo)}>
                <span>{i.indicador_nome}</span>
                <Link
                  to="/comparar"
                  search={() => {
                    const resto = parametroIndicadores(codigos.filter((x) => x !== c));
                    return resto ? { indicadores: resto } : {};
                  }}
                  resetScroll={false}
                  className="comparar-remover"
                >
                  <X size={16} aria-hidden="true" />
                  <span className="sr-only">Remover {i.indicador_nome}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {cheio ? (
        <p className="chart-note">
          Limite de {MAXIMO_COMPARADOS} indicadores. Remova um para escolher outro.
        </p>
      ) : (
        <form
          method="get"
          action="/comparar"
          className="comparar-form"
          onSubmit={(e) => {
            e.preventDefault();
            const escolhido = new FormData(e.currentTarget).get("adicionar");
            if (typeof escolhido === "string" && escolhido) ir([...atuais(), escolhido]);
          }}
        >
          {codigos.length > 0 && (
            <input type="hidden" name="indicadores" value={codigos.join(",")} />
          )}
          <label htmlFor="adicionar">Adicionar indicador</label>
          <div className="comparar-form-linha">
            <select id="adicionar" name="adicionar" defaultValue="">
              <option value="" disabled>
                Escolha um indicador
              </option>
              {eixos.map((e) => {
                const doTema = publicados.filter(
                  (i) => i.eixo === e.id && !codigos.includes(i.indicador_codigo),
                );
                return doTema.length > 0 ? (
                  <optgroup key={e.id} label={e.nome}>
                    {doTema.map((i) => (
                      <option key={i.indicador_codigo} value={i.indicador_codigo}>
                        {i.indicador_nome}
                      </option>
                    ))}
                  </optgroup>
                ) : null;
              })}
            </select>
            <Button type="submit" variant="outline">
              Adicionar
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
