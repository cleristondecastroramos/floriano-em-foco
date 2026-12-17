// Conferências das camadas do mapa (public/geo). Funções puras, usadas pelo gerador da malha
// e pelos testes: geometria válida, dentro do município e coerente entre as camadas.
// Coordenadas em graus (WGS 84). As áreas são aproximadas (projeção plana local), suficientes
// para comparar camadas entre si, não para publicar área oficial.

export type Posicao = [number, number];
export type Anel = Posicao[];
export type Geometria =
  | { type: "Polygon"; coordinates: Anel[] }
  | { type: "MultiPolygon"; coordinates: Anel[][] }
  | { type: "Point"; coordinates: Posicao };
export type Feicao = {
  type: "Feature";
  properties: Record<string, string | number | null>;
  geometry: Geometria;
};
export type Colecao = { type: "FeatureCollection"; features: Feicao[] };

/** Polígonos da feição (lista de anéis: o primeiro é o contorno, os outros são buracos). */
export function poligonos(g: Geometria): Anel[][] {
  if (g.type === "Polygon") return [g.coordinates];
  if (g.type === "MultiPolygon") return g.coordinates;
  return [];
}

const EPS = 1e-9;

function noSegmento(p: Posicao, a: Posicao, b: Posicao): boolean {
  const cruz = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  if (Math.abs(cruz) > EPS) return false;
  return (
    Math.min(a[0], b[0]) - EPS <= p[0] &&
    p[0] <= Math.max(a[0], b[0]) + EPS &&
    Math.min(a[1], b[1]) - EPS <= p[1] &&
    p[1] <= Math.max(a[1], b[1]) + EPS
  );
}

/** -1 fora, 0 na borda, 1 dentro do anel. */
function posicaoNoAnel(p: Posicao, anel: Anel): -1 | 0 | 1 {
  let dentro = false;
  for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
    const a = anel[i]!;
    const b = anel[j]!;
    if (noSegmento(p, a, b)) return 0;
    if (
      a[1] > p[1] !== b[1] > p[1] &&
      p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]
    ) {
      dentro = !dentro;
    }
  }
  return dentro ? 1 : -1;
}

/** O ponto está dentro da geometria ou na borda dela. */
export function contem(g: Geometria, p: Posicao): boolean {
  return poligonos(g).some(([contorno, ...buracos]) => {
    if (!contorno || posicaoNoAnel(p, contorno) === -1) return false;
    return buracos.every((b) => posicaoNoAnel(p, b) !== 1);
  });
}

/** Área aproximada em km², com a longitude corrigida pela latitude. */
export function areaKm2(g: Geometria): number {
  const KM_POR_GRAU = 111.32;
  let total = 0;
  for (const aneis of poligonos(g)) {
    aneis.forEach((anel, i) => {
      let soma = 0;
      for (let k = 0, j = anel.length - 1; k < anel.length; j = k++) {
        const a = anel[j]!;
        const b = anel[k]!;
        const cos = Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180);
        soma += a[0] * cos * b[1] - b[0] * cos * a[1];
      }
      const area = (Math.abs(soma) / 2) * KM_POR_GRAU * KM_POR_GRAU;
      total += i === 0 ? area : -area;
    });
  }
  return total;
}

function seCruzam(a: Posicao, b: Posicao, c: Posicao, d: Posicao): boolean {
  const o = (p: Posicao, q: Posicao, r: Posicao) =>
    Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  const o1 = o(a, b, c);
  const o2 = o(a, b, d);
  const o3 = o(c, d, a);
  const o4 = o(c, d, b);
  if (o1 !== o2 && o3 !== o4 && o1 !== 0 && o2 !== 0 && o3 !== 0 && o4 !== 0) return true;
  return false;
}

/** Problemas de um anel: aberto, curto, coordenada inválida ou arestas que se cruzam. */
export function problemasDoAnel(anel: Anel): string[] {
  const problemas: string[] = [];
  if (anel.length < 4) problemas.push(`anel com ${anel.length} pontos`);
  const [x0, y0] = anel[0] ?? [NaN, NaN];
  const [xn, yn] = anel.at(-1) ?? [NaN, NaN];
  if (x0 !== xn || y0 !== yn) problemas.push("anel aberto");
  if (anel.some(([x, y]) => !Number.isFinite(x) || !Number.isFinite(y))) {
    problemas.push("coordenada inválida");
  }
  const n = anel.length - 1;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue; // arestas vizinhas pelo fechamento
      if (seCruzam(anel[i]!, anel[i + 1]!, anel[j]!, anel[j + 1]!)) {
        problemas.push(`arestas ${i} e ${j} se cruzam`);
        return problemas;
      }
    }
  }
  return problemas;
}

/** Problemas de geometria de todas as feições da camada (lista vazia: tudo certo). */
export function problemasDaCamada(nome: string, camada: Colecao): string[] {
  const problemas: string[] = [];
  camada.features.forEach((f, i) => {
    const id = `${nome}[${f.properties["codigo"] ?? f.properties["nome"] ?? i}]`;
    if (f.geometry.type === "Point") {
      if (!f.geometry.coordinates.every(Number.isFinite)) problemas.push(`${id}: ponto inválido`);
      return;
    }
    for (const aneis of poligonos(f.geometry)) {
      for (const anel of aneis)
        for (const p of problemasDoAnel(anel)) problemas.push(`${id}: ${p}`);
    }
  });
  return problemas;
}

/** Feições da camada com algum vértice fora do recipiente (fora; a borda conta como dentro). */
export function foraDe(recipiente: Geometria, camada: Colecao): string[] {
  const fora: string[] = [];
  for (const f of camada.features) {
    const pontos =
      f.geometry.type === "Point"
        ? [f.geometry.coordinates]
        : poligonos(f.geometry).flatMap((aneis) => aneis.flat());
    if (pontos.some((p) => !contem(recipiente, p))) {
      fora.push(String(f.properties["codigo"] ?? f.properties["nome"] ?? "?"));
    }
  }
  return fora;
}

export const somaDasAreas = (camada: Colecao) =>
  camada.features.reduce((s, f) => s + areaKm2(f.geometry), 0);
