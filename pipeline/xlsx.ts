// Leitor mínimo de .xlsx (Office Open XML): só o necessário para ler valores de células
// de planilhas publicadas por órgãos oficiais. Descompacta apenas os arquivos usados.
// Não avalia fórmulas: usa o último valor calculado gravado no arquivo.
import { strFromU8, unzipSync } from "fflate";

export type Linha = { numero: number; celulas: Record<string, string> };

const ENTIDADES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

export function decodificarXml(texto: string): string {
  return texto.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (inteira, nome: string) => {
    if (nome[0] === "#") {
      const n =
        nome[1] === "x" || nome[1] === "X" ? parseInt(nome.slice(2), 16) : Number(nome.slice(1));
      return String.fromCodePoint(n);
    }
    return ENTIDADES[nome] ?? inteira;
  });
}

/** Junta os trechos <t> de um nó, ignorando a transcrição fonética (<rPh>). */
function textoDe(xml: string): string {
  const semFonetica = xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "");
  let texto = "";
  for (const m of semFonetica.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)) texto += m[1];
  return decodificarXml(texto);
}

function atributo(atributos: string, nome: string): string | undefined {
  return new RegExp(`\\b${nome}="([^"]*)"`).exec(atributos)?.[1];
}

export type Pasta = {
  planilhas: string[];
  /**
   * Lê as linhas de uma planilha. `manter` recebe o XML bruto de cada linha e permite descartar
   * linhas antes de montar as células (útil em planilhas com centenas de milhares de linhas).
   */
  lerPlanilha: (nome: string, manter?: (xmlDaLinha: string, numero: number) => boolean) => Linha[];
  /** Posição de um texto na tabela de textos compartilhados, ou undefined se não estiver lá. */
  indiceDoTexto: (texto: string) => number | undefined;
};

export function abrirXlsx(bytes: Uint8Array): Pasta {
  const indice = unzipSync(bytes, {
    filter: (f) =>
      ["xl/workbook.xml", "xl/_rels/workbook.xml.rels", "xl/sharedStrings.xml"].includes(f.name),
  });
  const ler = (nome: string) => {
    const arquivo = indice[nome];
    if (!arquivo) throw new Error(`arquivo ${nome} ausente no .xlsx`);
    return strFromU8(arquivo);
  };

  const alvos = new Map<string, string>();
  for (const m of ler("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\b([^>]*)\/?>/g)) {
    const id = atributo(m[1]!, "Id");
    const alvo = atributo(m[1]!, "Target");
    if (id && alvo) alvos.set(id, alvo.startsWith("/") ? alvo.slice(1) : `xl/${alvo}`);
  }
  const caminhos = new Map<string, string>();
  for (const m of ler("xl/workbook.xml").matchAll(/<sheet\b([^>]*)\/?>/g)) {
    const nome = atributo(m[1]!, "name");
    const id = atributo(m[1]!, "r:id");
    const alvo = id ? alvos.get(id) : undefined;
    if (nome && alvo) caminhos.set(decodificarXml(nome), alvo);
  }

  const compartilhadas = indice["xl/sharedStrings.xml"]
    ? [...ler("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textoDe(m[1]!))
    : [];

  function lerPlanilha(
    nome: string,
    manter?: (xmlDaLinha: string, numero: number) => boolean,
  ): Linha[] {
    const caminho = caminhos.get(nome);
    if (!caminho) throw new Error(`planilha "${nome}" não encontrada`);
    const arquivo = unzipSync(bytes, { filter: (f) => f.name === caminho })[caminho];
    if (!arquivo) throw new Error(`arquivo da planilha "${nome}" ausente`);
    const xml = strFromU8(arquivo);

    const linhas: Linha[] = [];
    for (const r of xml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)) {
      if (manter && !manter(r[2]!, Number(atributo(r[1]!, "r")))) continue;
      const celulas: Record<string, string> = {};
      for (const c of r[2]!.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = atributo(c[1]!, "r");
        const conteudo = c[2];
        if (!ref || conteudo === undefined) continue;
        const tipo = atributo(c[1]!, "t");
        const v = /<v>([\s\S]*?)<\/v>/.exec(conteudo)?.[1];
        let valor: string | undefined;
        if (tipo === "s" && v !== undefined) valor = compartilhadas[Number(v)];
        else if (tipo === "inlineStr") valor = textoDe(conteudo);
        else if (v !== undefined) valor = decodificarXml(v);
        if (valor !== undefined) celulas[ref.replace(/\d+$/, "")] = valor;
      }
      linhas.push({ numero: Number(atributo(r[1]!, "r")), celulas });
    }
    return linhas;
  }

  const indiceDoTexto = (texto: string) => {
    const i = compartilhadas.indexOf(texto);
    return i < 0 ? undefined : i;
  };

  return { planilhas: [...caminhos.keys()], lerPlanilha, indiceDoTexto };
}
