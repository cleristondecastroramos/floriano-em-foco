// Executa a ingestão das fontes. Uso:
//   npm run ingestao -- --seco              extrai e valida tudo, sem enviar ao banco
//   npm run ingestao -- ibge_estimativas_populacao
//   npm run ingestao                        todas as fontes (precisa das variáveis de ambiente)
// Cada fonte roda isolada: a falha de uma é registrada no banco e não impede as outras.
// O processo termina com código 1 se alguma fonte falhar, para o CI acusar.
import { pathToFileURL } from "node:url";

import {
  carregarLote,
  lerConfigIngestao,
  registrarFalha,
  type ConfigIngestao,
  type ResultadoCarga,
} from "./cliente.ts";
import type { Fonte, Lote } from "./lote.ts";
import * as anatelAcessos from "./fontes/anatel-acessos.ts";
import * as cnesEstabelecimentos from "./fontes/cnes-estabelecimentos.ts";
import * as ibgeCenso2022 from "./fontes/ibge-censo-2022.ts";
import * as ibgePopulacao from "./fontes/ibge-populacao.ts";
import * as inpeQueimadas from "./fontes/inpe-queimadas.ts";
import * as ipsBrasil from "./fontes/ips-brasil.ts";
import * as mapbiomas from "./fontes/mapbiomas.ts";
import * as inepIdeb from "./fontes/inep-ideb.ts";
import * as inepRendimento from "./fontes/inep-rendimento.ts";
import * as inepSinopse from "./fontes/inep-sinopse.ts";
import * as ibgeCempre from "./fontes/ibge-cempre.ts";
import * as ibgePam from "./fontes/ibge-pam.ts";
import * as ibgePibMunicipios from "./fontes/ibge-pib-municipios.ts";
import * as ibgePpm from "./fontes/ibge-ppm.ts";
import * as mdsMisocial from "./fontes/mds-misocial.ts";
import * as sinisa from "./fontes/sinisa.ts";
import * as fndeSiope from "./fontes/fnde-siope.ts";
import * as tesouroSiconfi from "./fontes/tesouro-siconfi.ts";
import * as tseEleicoes from "./fontes/tse-eleicoes.ts";

export type ModuloFonte = {
  CODIGO_FONTE: string;
  FONTE: Fonte;
  extrair: () => Promise<unknown>;
  transformar: (bruto: unknown) => Lote;
  /**
   * Motivo pelo qual a fonte não pode ser gravada no banco (ex.: licença por confirmar).
   * Com bloqueio, o modo seco funciona, mas a carga é recusada sem contato com o banco.
   */
  BLOQUEIO?: string | null;
  /** Fonte de carga manual (lê arquivos baixados): só roda quando pedida pelo nome. */
  SOB_PEDIDO?: boolean;
};

export const fontes: readonly ModuloFonte[] = [
  ibgePopulacao,
  ibgeCenso2022,
  cnesEstabelecimentos,
  inepSinopse,
  inepIdeb,
  inepRendimento,
  mdsMisocial,
  tesouroSiconfi,
  ibgePibMunicipios,
  ibgeCempre,
  ibgePam,
  ibgePpm,
  sinisa,
  inpeQueimadas,
  anatelAcessos,
  tseEleicoes,
  fndeSiope,
  ipsBrasil,
  mapbiomas,
];

export type Resultado =
  | { fonte: string; ok: true; lote: Lote; carga?: ResultadoCarga }
  | { fonte: string; ok: false; erro: string };

export async function executar(
  selecionadas: readonly ModuloFonte[],
  opcoes: { seco: boolean; config?: ConfigIngestao | undefined },
  dependencias: { carregar?: typeof carregarLote; falhar?: typeof registrarFalha } = {},
): Promise<Resultado[]> {
  const carregar = dependencias.carregar ?? carregarLote;
  const falhar = dependencias.falhar ?? registrarFalha;
  const resultados: Resultado[] = [];
  for (const fonte of selecionadas) {
    if (fonte.BLOQUEIO && !opcoes.seco && opcoes.config) {
      // Recusa antes de baixar e sem registrar falha: nada desta fonte chega ao banco.
      resultados.push({
        fonte: fonte.CODIGO_FONTE,
        ok: false,
        erro: `bloqueada: ${fonte.BLOQUEIO}`,
      });
      continue;
    }
    try {
      const lote = fonte.transformar(await fonte.extrair());
      if (opcoes.seco || !opcoes.config) {
        resultados.push({ fonte: fonte.CODIGO_FONTE, ok: true, lote });
      } else {
        const carga = await carregar(opcoes.config, lote);
        resultados.push({ fonte: fonte.CODIGO_FONTE, ok: true, lote, carga });
      }
    } catch (e) {
      const erro = e instanceof Error ? e.message : String(e);
      resultados.push({ fonte: fonte.CODIGO_FONTE, ok: false, erro });
      if (!opcoes.seco && opcoes.config) {
        try {
          await falhar(opcoes.config, fonte.FONTE, erro);
        } catch (e2) {
          const msg = e2 instanceof Error ? e2.message : String(e2);
          console.error(`[${fonte.CODIGO_FONTE}] não foi possível registrar a falha: ${msg}`);
        }
      }
    }
  }
  return resultados;
}

export function resumir(r: Resultado): string {
  if (!r.ok) return `[${r.fonte}] FALHOU: ${r.erro}`;
  const { lote } = r;
  const periodos = lote.valores.map((v) => v.periodo).sort();
  const contagem = (s: string) => lote.valores.filter((v) => v.situacao === s).length;
  const base =
    `[${r.fonte}] ${lote.valores.length} valores, ${lote.indicadores.length} indicador(es), ` +
    `períodos ${periodos[0] ?? "-"} a ${periodos.at(-1) ?? "-"} ` +
    `(ok ${contagem("ok")}, suprimido ${contagem("suprimido")}, indisponível ${contagem("indisponivel")})`;
  return r.carga
    ? `${base}; carga ${r.carga.carga_id}: ${r.carga.valores_alterados} alterado(s)`
    : `${base}; não enviado (modo seco)`;
}

async function principal(argv: string[]): Promise<number> {
  const seco = argv.includes("--seco");
  const nomes = argv.filter((a) => !a.startsWith("--"));
  const desconhecidas = nomes.filter((n) => !fontes.some((f) => f.CODIGO_FONTE === n));
  if (desconhecidas.length > 0) {
    console.error(`fonte(s) desconhecida(s): ${desconhecidas.join(", ")}`);
    console.error(`disponíveis: ${fontes.map((f) => f.CODIGO_FONTE).join(", ")}`);
    return 2;
  }
  // Sem nomes, roda todas as fontes liberadas; uma fonte bloqueada ou de carga manual só roda
  // se for pedida.
  const selecionadas = nomes.length
    ? fontes.filter((f) => nomes.includes(f.CODIGO_FONTE))
    : fontes.filter((f) => !f.SOB_PEDIDO && (!f.BLOQUEIO || seco));
  const config = seco ? undefined : lerConfigIngestao();
  const resultados = await executar(selecionadas, { seco, config });
  for (const r of resultados) (r.ok ? console.log : console.error)(resumir(r));
  return resultados.every((r) => r.ok) ? 0 : 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  principal(process.argv.slice(2)).then(
    (codigo) => {
      // exitCode em vez de exit(): deixa o Node fechar as conexões do fetch antes de sair.
      process.exitCode = codigo;
    },
    (e: unknown) => {
      console.error(e instanceof Error ? e.message : e);
      process.exitCode = 1;
    },
  );
}
