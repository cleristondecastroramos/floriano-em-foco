// Mapa interativo (Leaflet). Este módulo só é carregado no navegador e só na página /mapa
// (import dinâmico em mapa-interativo.tsx), para não pesar nas outras páginas.
import "leaflet/dist/leaflet.css";

import L from "leaflet";
import type { FeatureCollection, Geometry } from "geojson";
import { useEffect, useRef } from "react";

import {
  atribuicaoDaMalha,
  mapaDeFundo,
  type Divisao,
  type PropriedadesAglomerado,
  type PropriedadesBairro,
  type PropriedadesSetor,
  type PropriedadesSituacao,
} from "@/lib/mapa";

import { CORES } from "./cores";

export type CamadasDoMapa = {
  municipio: FeatureCollection<Geometry, PropriedadesBairro>;
  bairros: FeatureCollection<Geometry, PropriedadesBairro>;
  situacao: FeatureCollection<Geometry, PropriedadesSituacao>;
  setores: FeatureCollection<Geometry, PropriedadesSetor>;
  aglomerados: FeatureCollection<Geometry, PropriedadesAglomerado>;
};

const escapar = (texto: string) => texto.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function nomeDaFeicao(divisao: Divisao, p: Record<string, unknown>): string {
  if (divisao !== "setores") return String(p["nome"]);
  const situacao = p["situacao"] === "urbana" ? "urbano" : "rural";
  return `Setor ${situacao} ${String(p["codigo"])}`;
}

/** Cor e texto do valor de cada território, quando o mapa está colorido por um indicador. */
export type Coropletico = Record<string, { cor: string | null; texto: string }>;

function estilo(
  divisao: Divisao,
  p: Record<string, unknown>,
  coropletico: Coropletico | null,
): L.PathOptions {
  const base = { weight: 1.5, color: CORES.borda, fillOpacity: 0.35, className: "area-do-mapa" };
  if (coropletico) {
    const item = coropletico[String(p["codigo"])];
    return { ...base, fillOpacity: 0.8, fillColor: item?.cor ?? CORES.semDado };
  }
  if (divisao === "bairros") return { ...base, fillColor: CORES.bairro };
  const urbana = p["situacao"] === "urbana" || String(p["codigo"]).endsWith("_urbana");
  return {
    ...base,
    weight: divisao === "setores" ? 1 : 1.5,
    fillColor: urbana ? CORES.urbana : CORES.rural,
  };
}

export default function MapaLeaflet({
  camadas,
  divisao,
  coropletico,
}: {
  camadas: CamadasDoMapa;
  divisao: Divisao;
  coropletico: Coropletico | null;
}) {
  const elemento = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const grupo = useRef<L.LayerGroup | null>(null);
  const divisaoEnquadrada = useRef<Divisao | null>(null);

  useEffect(() => {
    if (!elemento.current) return;
    const m = L.map(elemento.current, { scrollWheelZoom: false, attributionControl: false });
    L.control.attribution({ prefix: false }).addTo(m);
    L.tileLayer(mapaDeFundo.urlDosBlocos, {
      maxZoom: mapaDeFundo.zoomMaximo,
      attribution: `${mapaDeFundo.atribuicao} | ${atribuicaoDaMalha}`,
    }).addTo(m);
    const contorno = L.geoJSON(camadas.municipio, {
      style: { color: CORES.municipio, weight: 3, fill: false },
      interactive: false,
    }).addTo(m);
    L.geoJSON(camadas.aglomerados, {
      pointToLayer: (f, latlng) =>
        L.circleMarker(latlng, {
          radius: 5,
          color: CORES.municipio,
          fillColor: CORES.aglomerado,
          fillOpacity: 1,
          weight: 2,
        }).bindTooltip(escapar(String(f.properties?.["nome"])), {
          permanent: true,
          direction: "right",
          className: "rotulo-aglomerado",
        }),
    }).addTo(m);
    m.fitBounds(contorno.getBounds());
    grupo.current = L.layerGroup().addTo(m);
    mapa.current = m;
    return () => {
      m.remove();
      mapa.current = null;
      divisaoEnquadrada.current = null;
    };
  }, [camadas]);

  useEffect(() => {
    const m = mapa.current;
    const g = grupo.current;
    if (!m || !g) return;
    g.clearLayers();
    const camada = L.geoJSON(camadas[divisao], {
      style: (f) => estilo(divisao, f?.properties ?? {}, coropletico),
      onEachFeature: (f, l) => {
        const p = f.properties ?? {};
        const valor =
          coropletico?.[String(p["codigo"])]?.texto ?? (coropletico ? "sem dado" : null);
        const texto = nomeDaFeicao(divisao, p) + (valor ? `: ${valor}` : "");
        l.bindTooltip(escapar(texto), { sticky: true });
      },
    });
    g.addLayer(camada);
    // Reenquadra só quando a divisão muda: trocar de indicador mantém o zoom de quem lê.
    if (divisaoEnquadrada.current === divisao) return;
    divisaoEnquadrada.current = divisao;
    if (divisao === "bairros") m.fitBounds(camada.getBounds(), { padding: [16, 16] });
    else m.fitBounds(L.geoJSON(camadas.municipio).getBounds());
  }, [camadas, divisao, coropletico]);

  return (
    <div
      ref={elemento}
      className="mapa"
      role="region"
      aria-label="Mapa de Floriano. As mesmas informações estão na tabela abaixo do mapa."
    />
  );
}
