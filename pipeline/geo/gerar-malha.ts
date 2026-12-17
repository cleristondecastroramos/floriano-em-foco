// Gera as camadas do mapa de Floriano em public/geo, a partir da malha de setores censitários
// do Censo 2022 (IBGE). Uso: npm run geo:malha
//
// Fontes (conferidas em 17/12/2026):
//   - setores do Piauí, geopackage em SIRGAS 2000 (EPSG:4674), com SITUACAO (Urbana/Rural),
//     CD_BAIRRO/NM_BAIRRO e NM_AGLOM:
//     https://geoftp.ibge.gov.br/organizacao_do_territorio/malhas_territoriais/malhas_de_setores_censitarios__divisoes_intramunicipais/censo_2022/setores/gpkg/UF/PI/
//   - bairros do Piauí, mesmo endereço em .../bairros/gpkg/UF/PI/ (só para conferência)
//   - contorno do município pela API de malhas v3, período 2022 (só para conferência)
//
// Todas as camadas saem da mesma malha de setores, simplificada uma única vez: assim bairros,
// área urbana/rural e município compartilham as mesmas bordas. Os bairros gerados pela fusão
// dos setores são comparados com o arquivo de bairros do IBGE (mesmos códigos e nomes).
// O arquivo nacional nunca vai para o site: só o recorte de Floriano, simplificado.
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";

import { buscarBytes, buscarJson } from "../http.ts";
import {
  areaKm2,
  foraDe,
  problemasDaCamada,
  somaDasAreas,
  type Colecao,
  type Feicao,
} from "./validar.ts";

const MUNICIPIO = "2203909";
const FTP =
  "https://geoftp.ibge.gov.br/organizacao_do_territorio/malhas_territoriais/" +
  "malhas_de_setores_censitarios__divisoes_intramunicipais/censo_2022";
export const ORIGENS = {
  setores: `${FTP}/setores/gpkg/UF/PI/PI_setores_CD2022.gpkg`,
  bairros: `${FTP}/bairros/gpkg/UF/PI/PI_bairros_CD2022.gpkg`,
  municipio:
    `https://servicodados.ibge.gov.br/api/v3/malhas/municipios/${MUNICIPIO}` +
    "?formato=application/vnd.geo+json&qualidade=maxima&periodo=2022",
} as const;

/** Parte dos vértices mantida na simplificação (mapshaper, Visvalingam ponderado). */
const SIMPLIFICACAO = "15%";
/** Casas decimais das coordenadas: 0,00001° ≈ 1 m. */
const PRECISAO = "0.00001";

export const CAMADAS = ["municipio", "situacao", "bairros", "setores", "aglomerados"] as const;
export type NomeCamada = (typeof CAMADAS)[number];

const executar = promisify(execFile);
const binMapshaper = createRequire(import.meta.url).resolve("mapshaper/bin/mapshaper");

/** Roda o mapshaper na pasta de trabalho, com caminhos relativos (no Windows, "C:\\..." confunde o leitor de opções). */
async function mapshaper(pasta: string, argumentos: string[]): Promise<void> {
  await executar(process.execPath, [binMapshaper, "-quiet", ...argumentos], {
    cwd: pasta,
    maxBuffer: 64 * 1024 * 1024,
  });
}

/** Data de publicação do arquivo no servidor do IBGE (cabeçalho Last-Modified). */
async function dataDoArquivo(url: string): Promise<string | null> {
  const r = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(60_000) });
  const data = r.headers.get("last-modified");
  return data ? new Date(data).toISOString().slice(0, 10) : null;
}

const ler = async (arquivo: string) => JSON.parse(await readFile(arquivo, "utf8")) as Colecao;

export async function gerar(destino: string): Promise<Record<string, unknown>> {
  const pasta = await mkdtemp(join(tmpdir(), "floriano-geo-"));
  try {
    await writeFile(join(pasta, "setores.gpkg"), await buscarBytes(ORIGENS.setores));
    await writeFile(join(pasta, "bairros.gpkg"), await buscarBytes(ORIGENS.bairros));
    const contornoApi = (await buscarJson(ORIGENS.municipio)) as Colecao;

    // O mapshaper só aceita pasta de saída que já existe.
    await mkdir(join(pasta, "saida"));
    const filtro = `CD_MUN=='${MUNICIPIO}'`;
    await mapshaper(pasta, [
      "-i",
      "setores.gpkg",
      "name=setores",
      "-filter",
      filtro,
      "-proj",
      "wgs84",
      "-clean",
      "-simplify",
      SIMPLIFICACAO,
      "keep-shapes",
      "-clean",
      // Bairros: fusão dos setores urbanos com código de bairro.
      "-filter",
      "CD_BAIRRO != null",
      "+",
      "name=bairros",
      "-dissolve",
      "CD_BAIRRO",
      "copy-fields=NM_BAIRRO",
      "target=bairros",
      "-each",
      "codigo=CD_BAIRRO, nome=NM_BAIRRO",
      "target=bairros",
      "-filter-fields",
      "codigo,nome",
      "target=bairros",
      // Situação do domicílio: área urbana e área rural.
      "-dissolve",
      "SITUACAO",
      "target=setores",
      "+",
      "name=situacao",
      "-each",
      `codigo='${MUNICIPIO}_' + SITUACAO.toLowerCase(), nome='Área ' + SITUACAO.toLowerCase()`,
      "target=situacao",
      "-filter-fields",
      "codigo,nome",
      "target=situacao",
      // Município: fusão de todos os setores.
      "-dissolve",
      "target=setores",
      "+",
      "name=municipio",
      "-each",
      `codigo='${MUNICIPIO}', nome='Floriano'`,
      "target=municipio",
      // Aglomerados rurais com nome: só um ponto para o rótulo.
      "-filter",
      "NM_AGLOM != null",
      "target=setores",
      "+",
      "name=aglomerados",
      "-dissolve",
      "NM_AGLOM",
      "target=aglomerados",
      "-points",
      "inner",
      "target=aglomerados",
      "-each",
      "nome=NM_AGLOM",
      "target=aglomerados",
      "-filter-fields",
      "nome",
      "target=aglomerados",
      // Setores: só como desenho, sem números.
      "-each",
      "codigo=CD_SETOR, situacao=SITUACAO.toLowerCase(), bairro=CD_BAIRRO",
      "target=setores",
      "-filter-fields",
      "codigo,situacao,bairro",
      "target=setores",
      "-o",
      "saida/",
      `target=${CAMADAS.join(",")}`,
      "format=geojson",
      `precision=${PRECISAO}`,
    ]);
    await mapshaper(pasta, [
      "-i",
      "bairros.gpkg",
      "-filter",
      filtro,
      "-proj",
      "wgs84",
      "-filter-fields",
      "CD_BAIRRO,NM_BAIRRO",
      "-o",
      "bairros-ibge.json",
      "format=geojson",
      "precision=0.0001",
    ]);

    const camadas = Object.fromEntries(
      await Promise.all(
        CAMADAS.map(async (c) => [c, await ler(join(pasta, "saida", `${c}.json`))]),
      ),
    ) as Record<NomeCamada, Colecao>;
    conferir(camadas, await ler(join(pasta, "bairros-ibge.json")), contornoApi);

    for (const c of CAMADAS) {
      await writeFile(join(destino, `${c}.json`), JSON.stringify(camadas[c]) + "\n");
    }
    const metadados = {
      fonte: "IBGE, Censo Demográfico 2022: malha de setores censitários",
      ano_malha: 2022,
      publicado_em: await dataDoArquivo(ORIGENS.setores),
      origens: ORIGENS,
      crs: "WGS 84 (EPSG:4326), reprojetado de SIRGAS 2000 (EPSG:4674)",
      simplificacao: `${SIMPLIFICACAO} dos vértices, mantendo a topologia (mapshaper)`,
      precisao_graus: Number(PRECISAO),
      gerado_em: new Date().toISOString().slice(0, 10),
      feicoes: Object.fromEntries(CAMADAS.map((c) => [c, camadas[c].features.length])),
    };
    await writeFile(join(destino, "metadados.json"), JSON.stringify(metadados, null, 2) + "\n");
    return metadados;
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
}

/** Confere as camadas geradas; qualquer problema interrompe a geração. */
export function conferir(
  camadas: Record<NomeCamada, Colecao>,
  bairrosIbge: Colecao,
  contornoApi: Colecao,
): void {
  const problemas = CAMADAS.flatMap((c) => problemasDaCamada(c, camadas[c]));
  const municipio = camadas.municipio.features[0];
  if (!municipio || camadas.municipio.features.length !== 1) problemas.push("município ausente");
  else {
    for (const c of ["situacao", "bairros", "setores", "aglomerados"] as const) {
      const fora = foraDe(municipio.geometry, camadas[c]);
      if (fora.length > 0) problemas.push(`${c} fora do município: ${fora.join(", ")}`);
    }
    // O contorno da API é mais generalizado: as áreas devem bater com folga de 1%.
    const api = contornoApi.features[0];
    const razao = api ? areaKm2(municipio.geometry) / areaKm2(api.geometry) : 0;
    if (Math.abs(razao - 1) > 0.01) problemas.push(`área difere da API de malhas (${razao})`);
    const soma = somaDasAreas(camadas.setores) / areaKm2(municipio.geometry);
    if (Math.abs(soma - 1) > 0.001) problemas.push(`setores não cobrem o município (${soma})`);
  }
  const urbana = camadas.situacao.features.find(
    (f) => f.properties["codigo"] === `${MUNICIPIO}_urbana`,
  );
  if (!urbana || camadas.situacao.features.length !== 2)
    problemas.push("situação sem urbana/rural");
  else {
    const fora = foraDe(urbana.geometry, camadas.bairros);
    if (fora.length > 0) problemas.push(`bairros fora da área urbana: ${fora.join(", ")}`);
  }
  const chave = (f: Feicao, codigo: string, nome: string) =>
    `${f.properties[codigo]}|${f.properties[nome]}`;
  const gerados = camadas.bairros.features.map((f) => chave(f, "codigo", "nome")).sort();
  const ibge = bairrosIbge.features.map((f) => chave(f, "CD_BAIRRO", "NM_BAIRRO")).sort();
  if (JSON.stringify(gerados) !== JSON.stringify(ibge)) {
    problemas.push("bairros da fusão dos setores diferem do arquivo de bairros do IBGE");
  }
  if (problemas.length > 0) throw new Error(`malha inválida:\n- ${problemas.join("\n- ")}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const destino = join(import.meta.dirname, "..", "..", "public", "geo");
  gerar(destino).then(
    (m) => console.log(JSON.stringify(m, null, 2)),
    (e: unknown) => {
      console.error(e instanceof Error ? e.message : e);
      process.exitCode = 1;
    },
  );
}
