import { ClientOnly, Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Suspense, lazy } from "react";

import { EstadoCarregando, EstadoErro } from "@/components/estados";
import { camadasQueryOptions } from "@/features/mapa/camadas";
import { CORES } from "@/features/mapa/cores";
import {
  colunasDaTabela,
  divisaoPadrao,
  divisoes,
  ehDivisao,
  linhasDaTabela,
  malha,
  mapaDeFundo,
  type Divisao,
} from "@/lib/mapa";
import { metaDaPagina } from "@/lib/site";
import type { CamadasDoMapa } from "@/features/mapa/mapa-leaflet";

const MapaLeaflet = lazy(() => import("@/features/mapa/mapa-leaflet"));

const descricao =
  "Mapa de Floriano com os bairros, a área urbana e rural e os setores censitários do Censo 2022, com uma tabela que traz as mesmas informações.";

export const Route = createFileRoute("/mapa")({
  validateSearch: (busca: Record<string, unknown>): { divisao?: Divisao } =>
    ehDivisao(busca["divisao"]) && busca["divisao"] !== divisaoPadrao
      ? { divisao: busca["divisao"] }
      : {},
  head: () => metaDaPagina({ titulo: "Mapa", descricao, caminho: "/mapa" }),
  component: PaginaDoMapa,
});

function PaginaDoMapa() {
  const { divisao = divisaoPadrao } = Route.useSearch();
  const navegar = useNavigate({ from: "/mapa" });
  const camadas = useQuery(camadasQueryOptions());
  const atual = divisoes.find((d) => d.id === divisao)!;

  return (
    <main id="conteudo" tabIndex={-1} className="page">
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
              onChange={() =>
                void navegar({
                  search: d.id === divisaoPadrao ? {} : { divisao: d.id },
                  replace: true,
                  resetScroll: false,
                })
              }
            />
            {d.nome}
          </label>
        ))}
      </fieldset>
      <p className="map-note">{atual.descricao}</p>
      <p className="map-note">
        Por enquanto o mapa mostra só os limites. Os números por bairro e por área urbana e rural,
        do Censo 2022, serão publicados na próxima etapa do projeto.
      </p>

      {camadas.isError ? (
        <EstadoErro
          titulo="Não foi possível carregar o mapa"
          aoTentarNovamente={() => void camadas.refetch()}
        />
      ) : !camadas.data ? (
        <EstadoCarregando mensagem="Carregando o mapa…" />
      ) : (
        <ConteudoDoMapa camadas={camadas.data} divisao={divisao} />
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

function ConteudoDoMapa({ camadas, divisao }: { camadas: CamadasDoMapa; divisao: Divisao }) {
  const linhas = linhasDaTabela(divisao, camadas);
  const [c1, c2, c3] = colunasDaTabela[divisao];
  const titulo = `${divisoes.find((d) => d.id === divisao)!.nome} de Floriano (Censo 2022)`;
  return (
    <>
      <ClientOnly fallback={<EstadoCarregando mensagem="Carregando o mapa…" />}>
        <Suspense fallback={<EstadoCarregando mensagem="Carregando o mapa…" />}>
          <MapaLeaflet camadas={camadas} divisao={divisao} />
        </Suspense>
      </ClientOnly>
      <Legenda divisao={divisao} />

      <h2 className="section-title">Tabela do mapa</h2>
      <div className="table-wrapper" role="region" aria-label={titulo} tabIndex={0}>
        <table className="data-table">
          <caption>{titulo}</caption>
          <thead>
            <tr>
              <th scope="col">{c1}</th>
              <th scope="col">{c2}</th>
              <th scope="col">{c3}</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) =>
              divisao === "setores" ? (
                <tr key={l.codigo}>
                  <th scope="row">{l.codigo}</th>
                  <td>{l.nome}</td>
                  <td>{l.detalhe}</td>
                </tr>
              ) : (
                <tr key={l.codigo}>
                  <th scope="row">{l.nome}</th>
                  <td>{l.codigo}</td>
                  <td>{l.detalhe}</td>
                </tr>
              ),
            )}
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

function Legenda({ divisao }: { divisao: Divisao }) {
  const itens: { cor: string; texto: string; contorno?: boolean; ponto?: boolean }[] = [
    { cor: CORES.municipio, texto: "Limite do município", contorno: true },
    ...(divisao === "bairros"
      ? [{ cor: CORES.bairro, texto: "Bairro (só na área urbana)" }]
      : [
          { cor: CORES.urbana, texto: divisao === "setores" ? "Setor urbano" : "Área urbana" },
          { cor: CORES.rural, texto: divisao === "setores" ? "Setor rural" : "Área rural" },
        ]),
    { cor: CORES.municipio, texto: "Aglomerado rural com nome", ponto: true },
  ];
  return (
    <div className="map-legend">
      <h2 className="map-legend-title">Legenda</h2>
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
        Passe o mouse ou toque numa área para ver o nome. O mapa de fundo é do {mapaDeFundo.nome}.
      </p>
    </div>
  );
}
