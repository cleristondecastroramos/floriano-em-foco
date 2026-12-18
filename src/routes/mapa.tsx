import { ClientOnly, Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Suspense, lazy, useMemo } from "react";

import { EstadoCarregando, EstadoErro } from "@/components/estados";
import { camadasQueryOptions } from "@/features/mapa/camadas";
import { CORES, coresDasClasses } from "@/features/mapa/cores";
import type { CamadasDoMapa, Coropletico } from "@/features/mapa/mapa-leaflet";
import {
  comUnidade,
  formatarData,
  formatarPeriodo,
  formatarValor,
  valoresNoMunicipioQueryOptions,
} from "@/lib/indicadores";
import {
  classificar,
  colunasDaTabela,
  divisaoPadrao,
  divisoes,
  ehDivisao,
  linhasDaTabela,
  malha,
  mapaDeFundo,
  type Divisao,
  type Faixa,
} from "@/lib/mapa";
import { metaDaPagina } from "@/lib/site";
import type { ValorNoMunicipio } from "@/types/banco";
import { Trilha } from "@/components/trilha";

const MapaLeaflet = lazy(() => import("@/features/mapa/mapa-leaflet"));

const descricao =
  "Mapa de Floriano com os bairros, a área urbana e rural e os setores censitários do Censo 2022, com números por bairro e por área e uma tabela que traz as mesmas informações.";

type Busca = { divisao?: Divisao; indicador?: string };

/** Nível territorial dos valores mostrados em cada divisão (setores não têm números). */
const nivelDaDivisao: Record<Divisao, ValorNoMunicipio["territorio_nivel"] | null> = {
  bairros: "bairro",
  situacao: "situacao",
  setores: null,
};

export const Route = createFileRoute("/mapa")({
  validateSearch: (busca: Record<string, unknown>): Busca => {
    const saida: Busca = {};
    if (ehDivisao(busca["divisao"]) && busca["divisao"] !== divisaoPadrao) {
      saida.divisao = busca["divisao"];
    }
    const indicador = busca["indicador"];
    if (typeof indicador === "string" && /^[a-z0-9_]{1,80}$/.test(indicador)) {
      saida.indicador = indicador;
    }
    return saida;
  },
  // Os números vêm do servidor junto com a página; se a consulta falhar, o mapa segue sem eles.
  loader: ({ context }) => context.queryClient.prefetchQuery(valoresNoMunicipioQueryOptions()),
  head: () => metaDaPagina({ titulo: "Mapa", descricao, caminho: "/mapa" }),
  component: PaginaDoMapa,
});

/** Indicadores com valor na divisão, um por código, na ordem do painel. */
function indicadoresDaDivisao(valores: ValorNoMunicipio[], divisao: Divisao) {
  const nivel = nivelDaDivisao[divisao];
  const porCodigo = new Map<string, ValorNoMunicipio>();
  for (const v of valores) {
    if (!v.exemplo && v.territorio_nivel === nivel && !porCodigo.has(v.indicador_codigo)) {
      porCodigo.set(v.indicador_codigo, v);
    }
  }
  return [...porCodigo.values()].sort((a, b) => a.eixo.localeCompare(b.eixo) || a.ordem - b.ordem);
}

function PaginaDoMapa() {
  const { divisao = divisaoPadrao, indicador } = Route.useSearch();
  const navegar = useNavigate({ from: "/mapa" });
  const camadas = useQuery(camadasQueryOptions());
  const valores = useQuery(valoresNoMunicipioQueryOptions());
  const atual = divisoes.find((d) => d.id === divisao)!;
  const disponiveis = indicadoresDaDivisao(valores.data ?? [], divisao);
  const escolhido = disponiveis.find((i) => i.indicador_codigo === indicador) ?? null;
  const valoresEscolhidos = escolhido
    ? (valores.data ?? []).filter(
        (v) =>
          v.indicador_codigo === escolhido.indicador_codigo &&
          v.territorio_nivel === nivelDaDivisao[divisao],
      )
    : [];

  const mudar = (busca: { divisao?: Divisao; indicador?: string | undefined }) =>
    void navegar({
      search: (atual): Busca => {
        const divisaoNova = "divisao" in busca ? busca.divisao : atual.divisao;
        const indicadorNovo = "indicador" in busca ? busca.indicador : atual.indicador;
        return {
          ...(divisaoNova && divisaoNova !== divisaoPadrao ? { divisao: divisaoNova } : {}),
          ...(indicadorNovo ? { indicador: indicadorNovo } : {}),
        };
      },
      replace: true,
      resetScroll: false,
    });

  return (
    <main id="conteudo" tabIndex={-1} className="page">
      <Trilha passos={[{ rotulo: "Início", to: "/" }, { rotulo: "Mapa" }]} />
      <header className="page-header">
        <p className="eyebrow">FLORIANO EM FOCO</p>
        <h1 className="page-title">Mapa</h1>
        <p className="page-description">{descricao}</p>
      </header>

      <fieldset className="map-options">
        <legend>Divisão exibida</legend>
        {divisoes.map((d) => (
          <label key={d.id}>
            <input
              type="radio"
              name="divisao"
              value={d.id}
              checked={d.id === divisao}
              onChange={() => mudar({ divisao: d.id })}
            />
            {d.nome}
          </label>
        ))}
      </fieldset>
      <p className="map-note">{atual.descricao}</p>

      {nivelDaDivisao[divisao] === null ? null : disponiveis.length > 0 ? (
        <div className="map-indicator">
          <label htmlFor="indicador-do-mapa">Colorir o mapa por</label>
          <select
            id="indicador-do-mapa"
            value={escolhido?.indicador_codigo ?? ""}
            onChange={(e) => mudar({ indicador: e.target.value || undefined })}
          >
            <option value="">Nenhum indicador (só os limites)</option>
            {disponiveis.map((i) => (
              <option key={i.indicador_codigo} value={i.indicador_codigo}>
                {i.indicador_nome}
              </option>
            ))}
          </select>
        </div>
      ) : valores.isError ? (
        <p className="map-note">
          Não foi possível carregar os números por bairro agora. O mapa mostra só os limites.
        </p>
      ) : valores.isSuccess ? (
        <p className="map-note">Ainda não há números publicados para esta divisão.</p>
      ) : null}

      {camadas.isError ? (
        <EstadoErro
          titulo="Não foi possível carregar o mapa"
          aoTentarNovamente={() => void camadas.refetch()}
        />
      ) : !camadas.data ? (
        <EstadoCarregando mensagem="Carregando o mapa…" />
      ) : (
        <ConteudoDoMapa
          camadas={camadas.data}
          divisao={divisao}
          indicador={escolhido}
          valores={valoresEscolhidos}
        />
      )}

      <p className="page-footer-note">
        Limites: {malha.fonte}, malha publicada pelo IBGE em 12/11/2024. Mapa de fundo:{" "}
        <a href="https://www.openstreetmap.org/copyright">colaboradores do OpenStreetMap</a>. Veja
        como o mapa foi feito e os cuidados na leitura em{" "}
        <Link to="/metodologia" hash="mapa">
          Metodologia
        </Link>
        . Encontrou um erro no mapa de fundo?{" "}
        <a href="https://www.openstreetmap.org/fixthemap">Avise o OpenStreetMap</a>.
      </p>
    </main>
  );
}

const textoDoValor = (
  v: Pick<ValorNoMunicipio, "valor" | "situacao" | "casas_decimais" | "unidade">,
) => (v.situacao === "ok" ? comUnidade(formatarValor(v), v.unidade) : formatarValor(v));

function ConteudoDoMapa({
  camadas,
  divisao,
  indicador,
  valores,
}: {
  camadas: CamadasDoMapa;
  divisao: Divisao;
  indicador: ValorNoMunicipio | null;
  valores: ValorNoMunicipio[];
}) {
  const linhas = linhasDaTabela(divisao, camadas);
  const [c1, c2, c3] = colunasDaTabela[divisao];
  const nomeDaDivisao = divisoes.find((d) => d.id === divisao)!.nome;
  const titulo = indicador
    ? `${indicador.indicador_nome}: ${nomeDaDivisao.toLowerCase()} de Floriano`
    : `${nomeDaDivisao} de Floriano (Censo 2022)`;
  const porTerritorio = new Map(valores.map((v) => [v.territorio_codigo, v]));

  const { coropletico, faixas, cores } = useMemo(() => {
    if (!indicador) return { coropletico: null, faixas: [] as Faixa[], cores: [] as string[] };
    const { classes, faixas } = classificar(
      valores.map((v) => ({
        codigo: v.territorio_codigo,
        valor: v.situacao === "ok" ? v.valor : null,
      })),
      divisao === "bairros" ? 5 : 2,
    );
    const cores = coresDasClasses(faixas.length);
    const coropletico: Coropletico = Object.fromEntries(
      valores.map((v) => {
        const classe = classes.get(v.territorio_codigo);
        return [
          v.territorio_codigo,
          { cor: classe === undefined ? null : cores[classe]!, texto: textoDoValor(v) },
        ];
      }),
    );
    return { coropletico, faixas, cores };
  }, [indicador, valores, divisao]);

  const atualizadoEm = valores.reduce<string | null>(
    (m, v) => (m === null || v.atualizado_em > m ? v.atualizado_em : m),
    null,
  );

  return (
    <>
      <ClientOnly fallback={<EstadoCarregando mensagem="Carregando o mapa…" />}>
        <Suspense fallback={<EstadoCarregando mensagem="Carregando o mapa…" />}>
          <MapaLeaflet camadas={camadas} divisao={divisao} coropletico={coropletico} />
        </Suspense>
      </ClientOnly>
      <Legenda
        divisao={divisao}
        indicador={indicador}
        faixas={faixas}
        cores={cores}
        temSemDado={linhas.some((l) => coropletico?.[l.codigo]?.cor == null)}
      />
      {indicador && (
        <p className="map-note">
          {indicador.indicador_nome}, {formatarPeriodo(indicador.periodo, indicador.granularidade)}.
          Fonte: {indicador.fonte_nome}.
          {atualizadoEm && <> Atualizado em {formatarData(atualizadoEm)}.</>} Como calcular e
          cuidados na leitura:{" "}
          <Link to="/indicadores/$codigo" params={{ codigo: indicador.indicador_codigo }}>
            página do indicador
          </Link>
          .
        </p>
      )}

      <h2 className="section-title">Tabela do mapa</h2>
      <div className="table-wrapper" role="region" aria-label={titulo} tabIndex={0}>
        <table className="data-table">
          <caption>{titulo}</caption>
          <thead>
            <tr>
              <th scope="col">{c1}</th>
              {indicador && (
                <th scope="col" className="numeric">
                  {indicador.indicador_nome} ({indicador.unidade})
                </th>
              )}
              <th scope="col">{c2}</th>
              <th scope="col">{c3}</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => {
              const valor = porTerritorio.get(l.codigo);
              return divisao === "setores" ? (
                <tr key={l.codigo}>
                  <th scope="row">{l.codigo}</th>
                  <td>{l.nome}</td>
                  <td>{l.detalhe}</td>
                </tr>
              ) : (
                <tr key={l.codigo}>
                  <th scope="row">{l.nome}</th>
                  {indicador && (
                    <td className="numeric">{valor ? textoDoValor(valor) : "Sem dado"}</td>
                  )}
                  <td>{l.codigo}</td>
                  <td>{l.detalhe}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="map-note">
        Aglomerados rurais com nome, mostrados no mapa só como referência (sem números próprios):{" "}
        {camadas.aglomerados.features.map((f) => f.properties.nome).join(", ")}.
      </p>
    </>
  );
}

/** Menor número de casas (a partir das do indicador, até 3) que separa faixas vizinhas. */
function casasDaLegenda(faixas: Faixa[], minimo: number) {
  for (let casas = minimo; casas < 3; casas++) {
    const fator = 10 ** casas;
    const separa = faixas.every(
      (f, i) => i === 0 || Math.round(f.min * fator) > Math.round(faixas[i - 1]!.max * fator),
    );
    if (separa) return casas;
  }
  return 3;
}

function Legenda({
  divisao,
  indicador,
  faixas,
  cores,
  temSemDado,
}: {
  divisao: Divisao;
  indicador: ValorNoMunicipio | null;
  faixas: Faixa[];
  cores: string[];
  temSemDado: boolean;
}) {
  // Casas decimais suficientes para que o fim de uma faixa e o início da seguinte não pareçam
  // iguais depois do arredondamento (ex.: 90,18 e 90,21 viram "90,2%" com uma casa).
  const casas = indicador ? casasDaLegenda(faixas, indicador.casas_decimais) : 0;
  const numero = (x: number) =>
    indicador
      ? comUnidade(
          formatarValor({ valor: x, situacao: "ok", casas_decimais: casas }),
          indicador.unidade,
        )
      : String(x);
  type Item = { cor: string; texto: string; contorno?: boolean; ponto?: boolean; cheia?: boolean };
  const itens: Item[] = [
    { cor: CORES.municipio, texto: "Limite do município", contorno: true },
    ...(indicador
      ? [
          ...faixas.map((f, i) => ({
            cor: cores[i]!,
            cheia: true,
            texto: f.min === f.max ? numero(f.min) : `${numero(f.min)} a ${numero(f.max)}`,
          })),
          ...(temSemDado ? [{ cor: CORES.semDado, cheia: true, texto: "Sem dado" }] : []),
        ]
      : divisao === "bairros"
        ? [{ cor: CORES.bairro, texto: "Bairro (só na área urbana)" }]
        : [
            { cor: CORES.urbana, texto: divisao === "setores" ? "Setor urbano" : "Área urbana" },
            { cor: CORES.rural, texto: divisao === "setores" ? "Setor rural" : "Área rural" },
          ]),
    { cor: CORES.municipio, texto: "Aglomerado rural com nome", ponto: true },
  ];
  return (
    <div className="map-legend">
      <h2 className="map-legend-title">
        Legenda{indicador ? `: ${indicador.indicador_nome}` : ""}
      </h2>
      <ul>
        {itens.map((i) => (
          <li key={i.texto}>
            <span
              aria-hidden="true"
              className={i.ponto ? "swatch swatch-ponto" : "swatch"}
              style={
                i.contorno
                  ? { borderColor: i.cor, borderWidth: 3 }
                  : i.ponto
                    ? { borderColor: i.cor, background: CORES.aglomerado }
                    : i.cheia
                      ? { background: i.cor, borderColor: CORES.borda }
                      : {
                          background: `color-mix(in srgb, ${i.cor} 45%, white)`,
                          borderColor: CORES.borda,
                        }
              }
            />
            {i.texto}
          </li>
        ))}
      </ul>
      <p className="map-note">
        {indicador
          ? "Cores mais escuras indicam valores maiores. As faixas dividem as áreas em grupos de tamanho parecido; os valores exatos estão na tabela."
          : "Passe o mouse ou toque numa área para ver o nome."}{" "}
        O mapa de fundo é do {mapaDeFundo.nome}.
      </p>
    </div>
  );
}
