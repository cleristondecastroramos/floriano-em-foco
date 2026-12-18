/**
 * Configuração do mapa: mapa de fundo (blocos), camadas em public/geo e funções puras usadas
 * pela página /mapa, pela tabela alternativa e pelo CSP (src/lib/seguranca.ts).
 * Sem zod nem Leaflet aqui: este arquivo vai para o navegador em toda página.
 */

/**
 * Mapa de fundo. Para trocar de provedor, mude só este objeto: o endereço dos blocos, a
 * origem liberada no CSP (img-src), a atribuição e a política de uso.
 * Política dos blocos do OpenStreetMap: https://operations.osmfoundation.org/policies/tiles/
 * (uso interativo, sem baixar blocos em massa nem guardar para uso offline, atribuição visível
 * e cabeçalho Referer enviado pelo navegador).
 */
export const mapaDeFundo = {
  nome: "OpenStreetMap",
  urlDosBlocos: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  origem: "https://tile.openstreetmap.org",
  atribuicao:
    '&copy; <a href="https://www.openstreetmap.org/copyright">colaboradores do OpenStreetMap</a>',
  zoomMaximo: 19,
  politicaDeUso: "https://operations.osmfoundation.org/policies/tiles/",
  privacidade: "https://wiki.osmfoundation.org/wiki/Privacy_Policy",
} as const;

/** Metadados das camadas, iguais a public/geo/metadados.json (conferidos em teste). */
export const malha = {
  ano: 2022,
  publicadaEm: "2024-11-12",
  fonte: "IBGE, Censo Demográfico 2022",
  url: "https://geoftp.ibge.gov.br/organizacao_do_territorio/malhas_territoriais/malhas_de_setores_censitarios__divisoes_intramunicipais/censo_2022/",
} as const;

export const atribuicaoDaMalha = `Limites: <a href="${malha.url}">${malha.fonte}</a> (malha publicada em 12/11/2024)`;

export type Divisao = "bairros" | "situacao" | "setores";

export const divisoes: { id: Divisao; nome: string; descricao: string }[] = [
  {
    id: "bairros",
    nome: "Bairros",
    descricao:
      "Os 40 bairros definidos pelo IBGE para o Censo 2022, todos na área urbana. A área rural não tem bairros.",
  },
  {
    id: "situacao",
    nome: "Área urbana e rural",
    descricao: "Situação do domicílio no Censo 2022: área urbana e área rural do município.",
  },
  {
    id: "setores",
    nome: "Setores censitários",
    descricao:
      "As 123 áreas de coleta do Censo 2022. Aparecem só como desenho: os números ficam por bairro e por área urbana ou rural.",
  },
];

export const divisaoPadrao: Divisao = "bairros";

export function ehDivisao(valor: unknown): valor is Divisao {
  return divisoes.some((d) => d.id === valor);
}

/** Endereço do arquivo de cada camada (servido como arquivo estático). */
export const arquivoDaCamada = (camada: Divisao | "municipio" | "aglomerados") =>
  `/geo/${camada}.json`;

export type PropriedadesBairro = { codigo: string; nome: string };
export type PropriedadesSituacao = { codigo: string; nome: string };
export type PropriedadesSetor = {
  codigo: string;
  situacao: "urbana" | "rural";
  bairro: string | null;
};
export type PropriedadesAglomerado = { nome: string };

type ComPropriedades<P> = { features: { properties: P }[] };

export type LinhaDaTabela = { codigo: string; nome: string; detalhe: string };

const ordenarPorNome = (a: LinhaDaTabela, b: LinhaDaTabela) =>
  a.nome.localeCompare(b.nome, "pt-BR");

/** Linhas da tabela que substitui o mapa, para a divisão escolhida. */
export function linhasDaTabela(
  divisao: Divisao,
  camadas: {
    bairros: ComPropriedades<PropriedadesBairro>;
    situacao: ComPropriedades<PropriedadesSituacao>;
    setores: ComPropriedades<PropriedadesSetor>;
  },
): LinhaDaTabela[] {
  const setores = camadas.setores.features.map((f) => f.properties);
  const nomesDosBairros = new Map(
    camadas.bairros.features.map((f) => [f.properties.codigo, f.properties.nome]),
  );
  const contar = (filtro: (s: PropriedadesSetor) => boolean) => {
    const n = setores.filter(filtro).length;
    return `${n} ${n === 1 ? "setor censitário" : "setores censitários"}`;
  };
  if (divisao === "bairros") {
    return camadas.bairros.features
      .map(({ properties: b }) => ({
        codigo: b.codigo,
        nome: b.nome,
        detalhe: contar((s) => s.bairro === b.codigo),
      }))
      .sort(ordenarPorNome);
  }
  if (divisao === "situacao") {
    return camadas.situacao.features
      .map(({ properties: a }) => ({
        codigo: a.codigo,
        nome: a.nome,
        detalhe: contar((s) => a.codigo.endsWith(`_${s.situacao}`)),
      }))
      .sort((a, b) => (a.codigo.endsWith("_urbana") ? -1 : b.codigo.endsWith("_urbana") ? 1 : 0));
  }
  return setores
    .map((s) => ({
      codigo: s.codigo,
      nome: s.bairro
        ? (nomesDosBairros.get(s.bairro) ?? s.bairro)
        : s.situacao === "urbana"
          ? "Área urbana, sem bairro"
          : "Área rural",
      detalhe: s.situacao === "urbana" ? "Urbana" : "Rural",
    }))
    .sort((a, b) => a.codigo.localeCompare(b.codigo));
}

/** Cabeçalhos das colunas da tabela, por divisão. */
export const colunasDaTabela: Record<Divisao, [string, string, string]> = {
  bairros: ["Bairro", "Código do IBGE", "Formado por"],
  situacao: ["Área", "Código", "Formada por"],
  setores: ["Setor censitário (código do IBGE)", "Bairro", "Situação"],
};

/**
 * Classes de um mapa coroplético: limites por quantis, para quando houver valores por bairro
 * ou por área (Fase C). Valores nulos ficam fora das classes e aparecem como "sem dado".
 */
export function classesPorQuantis(valores: (number | null)[], quantidade = 5): number[] {
  const ordenados = valores
    .filter((v): v is number => v !== null && Number.isFinite(v))
    .sort((a, b) => a - b);
  if (ordenados.length === 0) return [];
  const limites: number[] = [];
  for (let i = 1; i < quantidade; i++) {
    const limite = ordenados[Math.floor((i * ordenados.length) / quantidade)]!;
    if (limite > ordenados[0]! && !limites.includes(limite)) limites.push(limite);
  }
  return limites;
}

/** Índice da classe de um valor (0 = menor), ou null quando não há dado. */
export function classeDoValor(valor: number | null, limites: number[]): number | null {
  if (valor === null || !Number.isFinite(valor)) return null;
  const i = limites.findIndex((l) => valor < l);
  return i === -1 ? limites.length : i;
}

export type Faixa = { min: number; max: number };

/**
 * Divide os valores em até `quantidade` classes por quantis e descreve cada classe pelo menor e
 * pelo maior valor que ela realmente contém (classes vazias são descartadas). Valores nulos
 * ficam sem classe ("sem dado").
 */
export function classificar(
  valores: { codigo: string; valor: number | null }[],
  quantidade = 5,
): { classes: Map<string, number>; faixas: Faixa[] } {
  const limites = classesPorQuantis(
    valores.map((v) => v.valor),
    quantidade,
  );
  const brutas = new Map<string, number>();
  const faixasBrutas = new Map<number, Faixa>();
  for (const { codigo, valor } of valores) {
    const classe = classeDoValor(valor, limites);
    if (classe === null || valor === null) continue;
    brutas.set(codigo, classe);
    const f = faixasBrutas.get(classe);
    faixasBrutas.set(
      classe,
      f ? { min: Math.min(f.min, valor), max: Math.max(f.max, valor) } : { min: valor, max: valor },
    );
  }
  const ordem = [...faixasBrutas.keys()].sort((a, b) => a - b);
  const novoIndice = new Map(ordem.map((c, i) => [c, i]));
  return {
    classes: new Map([...brutas].map(([codigo, c]) => [codigo, novoIndice.get(c)!])),
    faixas: ordem.map((c) => faixasBrutas.get(c)!),
  };
}
