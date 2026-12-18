// Leitura de arquivos dentro de um .zip remoto sem baixar o zip inteiro.
//
// Usa pedidos HTTP com o cabeçalho Range: primeiro o fim do arquivo (onde fica o índice do zip,
// o "diretório central"), depois só os bytes da entrada desejada. Serve para zips grandes como
// os da Anatel (1 a 3 GB), dos quais usamos poucos arquivos. Aceita o formato ZIP64, usado
// quando o zip passa de 4 GB ou de 65.535 entradas.
import { inflateSync } from "fflate";

import { buscarFaixa, type OpcoesBusca } from "./http.ts";

export type EntradaZip = {
  nome: string;
  metodo: number;
  tamanhoComprimido: number;
  tamanhoOriginal: number;
  deslocamento: number;
};

export type ZipRemoto = {
  url: string;
  entradas: EntradaZip[];
  /** Baixa e descomprime uma entrada pelo nome exato. */
  ler: (nome: string) => Promise<Uint8Array>;
};

const FIM_DIRETORIO = 0x06054b50;
const FIM_DIRETORIO_64 = 0x06064b50;
const LOCALIZADOR_64 = 0x07064b50;
const CABECALHO_CENTRAL = 0x02014b50;
const CABECALHO_LOCAL = 0x04034b50;
const MAXIMO_32 = 0xffffffff;
/** O comentário do zip tem no máximo 65.535 bytes; o fim do diretório vem antes dele. */
const CAUDA = 65_536 + 22;

const visao = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const u64 = (v: DataView, i: number) => Number(v.getBigUint64(i, true));

/** Acha a última assinatura `assinatura` em `bytes`, procurando de trás para a frente. */
function procurarDoFim(bytes: Uint8Array, assinatura: number): number {
  const v = visao(bytes);
  for (let i = bytes.length - 4; i >= 0; i--) {
    if (v.getUint32(i, true) === assinatura) return i;
  }
  return -1;
}

/** Lê o diretório central (já baixado) e devolve as entradas. */
export function lerDiretorioCentral(diretorio: Uint8Array, quantidade: number): EntradaZip[] {
  const v = visao(diretorio);
  const decodificar = new TextDecoder("utf-8");
  const entradas: EntradaZip[] = [];
  let p = 0;
  for (let n = 0; n < quantidade; n++) {
    if (v.getUint32(p, true) !== CABECALHO_CENTRAL) {
      throw new Error(`diretório central do zip corrompido na entrada ${n + 1}`);
    }
    const metodo = v.getUint16(p + 10, true);
    let tamanhoComprimido = v.getUint32(p + 20, true);
    let tamanhoOriginal = v.getUint32(p + 24, true);
    const tamNome = v.getUint16(p + 28, true);
    const tamExtra = v.getUint16(p + 30, true);
    const tamComentario = v.getUint16(p + 32, true);
    let deslocamento = v.getUint32(p + 42, true);
    const nome = decodificar.decode(diretorio.subarray(p + 46, p + 46 + tamNome));
    // Campo extra ZIP64 (id 0x0001): traz, nesta ordem, só os valores que estouraram 32 bits.
    let e = p + 46 + tamNome;
    const fimExtra = e + tamExtra;
    while (e + 4 <= fimExtra) {
      const id = v.getUint16(e, true);
      const tam = v.getUint16(e + 2, true);
      if (id === 0x0001) {
        let k = e + 4;
        if (tamanhoOriginal === MAXIMO_32) {
          tamanhoOriginal = u64(v, k);
          k += 8;
        }
        if (tamanhoComprimido === MAXIMO_32) {
          tamanhoComprimido = u64(v, k);
          k += 8;
        }
        if (deslocamento === MAXIMO_32) deslocamento = u64(v, k);
      }
      e += 4 + tam;
    }
    entradas.push({ nome, metodo, tamanhoComprimido, tamanhoOriginal, deslocamento });
    p = fimExtra + tamComentario;
  }
  return entradas;
}

export async function abrirZipRemoto(url: string, opcoes: OpcoesBusca = {}): Promise<ZipRemoto> {
  const { total } = await buscarFaixa(url, 0, 0, opcoes);
  const inicioCauda = Math.max(0, total - CAUDA);
  const { bytes: cauda } = await buscarFaixa(url, inicioCauda, total - 1, opcoes);
  const iFim = procurarDoFim(cauda, FIM_DIRETORIO);
  if (iFim < 0) throw new Error(`${url}: fim do diretório do zip não encontrado`);
  const vc = visao(cauda);
  let quantidade = vc.getUint16(iFim + 10, true);
  let tamanho = vc.getUint32(iFim + 12, true);
  let inicio = vc.getUint32(iFim + 16, true);
  if (quantidade === 0xffff || tamanho === MAXIMO_32 || inicio === MAXIMO_32) {
    // ZIP64: o localizador fica logo antes do fim do diretório e aponta para o registro de 64 bits.
    const iLocalizador = iFim - 20;
    if (iLocalizador < 0 || vc.getUint32(iLocalizador, true) !== LOCALIZADOR_64) {
      throw new Error(`${url}: localizador ZIP64 não encontrado`);
    }
    const posicao64 = u64(vc, iLocalizador + 8);
    const { bytes: registro } = await buscarFaixa(url, posicao64, posicao64 + 55, opcoes);
    const vr = visao(registro);
    if (vr.getUint32(0, true) !== FIM_DIRETORIO_64) {
      throw new Error(`${url}: registro ZIP64 inválido`);
    }
    quantidade = u64(vr, 32);
    tamanho = u64(vr, 40);
    inicio = u64(vr, 48);
  }
  const { bytes: diretorio } = await buscarFaixa(url, inicio, inicio + tamanho - 1, opcoes);
  const entradas = lerDiretorioCentral(diretorio, quantidade);

  async function ler(nome: string): Promise<Uint8Array> {
    const entrada = entradas.find((e) => e.nome === nome);
    if (!entrada) throw new Error(`${url}: ${nome} não está no zip`);
    // O cabeçalho local repete o nome e pode ter um extra diferente do central.
    const { bytes: local } = await buscarFaixa(
      url,
      entrada.deslocamento,
      entrada.deslocamento + 29,
      opcoes,
    );
    const vl = visao(local);
    if (vl.getUint32(0, true) !== CABECALHO_LOCAL)
      throw new Error(`${nome}: cabeçalho local inválido`);
    const dados = entrada.deslocamento + 30 + vl.getUint16(26, true) + vl.getUint16(28, true);
    const { bytes } = entrada.tamanhoComprimido
      ? await buscarFaixa(url, dados, dados + entrada.tamanhoComprimido - 1, opcoes)
      : { bytes: new Uint8Array() };
    const conteudo =
      entrada.metodo === 8
        ? inflateSync(bytes, { out: new Uint8Array(entrada.tamanhoOriginal) })
        : entrada.metodo === 0
          ? bytes
          : null;
    if (!conteudo) throw new Error(`${nome}: método de compressão ${entrada.metodo} não suportado`);
    if (conteudo.length !== entrada.tamanhoOriginal) {
      throw new Error(`${nome}: tamanho descomprimido diferente do índice do zip`);
    }
    return conteudo;
  }

  return { url, entradas, ler };
}
