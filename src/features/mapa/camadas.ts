import { queryOptions } from "@tanstack/react-query";

import { arquivoDaCamada } from "@/lib/mapa";

import type { CamadasDoMapa } from "./mapa-leaflet";

const nomes = ["municipio", "bairros", "situacao", "setores", "aglomerados"] as const;

async function baixar(nome: (typeof nomes)[number]) {
  const resposta = await fetch(arquivoDaCamada(nome));
  if (!resposta.ok) throw new Error(`Não foi possível carregar a camada ${nome}.`);
  return [nome, await resposta.json()] as const;
}

/** As camadas do mapa, baixadas uma vez por visita (arquivos estáticos em public/geo). */
export const camadasQueryOptions = () =>
  queryOptions({
    queryKey: ["geo", "camadas"],
    queryFn: async () => Object.fromEntries(await Promise.all(nomes.map(baixar))) as CamadasDoMapa,
    staleTime: Infinity,
  });
