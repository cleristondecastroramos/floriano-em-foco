// @vitest-environment node
import { deflateSync, strToU8, strFromU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";

import { buscarFaixa } from "../http.ts";
import { abrirZipRemoto } from "../zip-remoto.ts";
import { servidorDeFaixas } from "./servidor-de-faixas.ts";

/** Zip com uma entrada comprimida e os campos ZIP64 que zips acima de 4 GB usam. */
function zip64(nome: string, conteudo: Uint8Array): Uint8Array {
  const dados = deflateSync(conteudo);
  const nomeB = strToU8(nome);
  const partes: Uint8Array[] = [];
  const bloco = (tam: number, escrever: (v: DataView) => void) => {
    const b = new Uint8Array(tam);
    escrever(new DataView(b.buffer));
    partes.push(b);
    return b;
  };
  // Cabeçalho local: tamanhos em 0xFFFFFFFF e extra ZIP64 com os tamanhos reais.
  bloco(30, (v) => {
    v.setUint32(0, 0x04034b50, true);
    v.setUint16(8, 8, true);
    v.setUint32(18, 0xffffffff, true);
    v.setUint32(22, 0xffffffff, true);
    v.setUint16(26, nomeB.length, true);
    v.setUint16(28, 20, true);
  });
  partes.push(nomeB);
  bloco(20, (v) => {
    v.setUint16(0, 1, true);
    v.setUint16(2, 16, true);
    v.setBigUint64(4, BigInt(conteudo.length), true);
    v.setBigUint64(12, BigInt(dados.length), true);
  });
  partes.push(dados);
  const inicioCentral = partes.reduce((s, p) => s + p.length, 0);
  // Diretório central: tamanhos e deslocamento no extra ZIP64.
  bloco(46, (v) => {
    v.setUint32(0, 0x02014b50, true);
    v.setUint16(10, 8, true);
    v.setUint32(20, 0xffffffff, true);
    v.setUint32(24, 0xffffffff, true);
    v.setUint16(28, nomeB.length, true);
    v.setUint16(30, 28, true);
    v.setUint32(42, 0xffffffff, true);
  });
  partes.push(nomeB);
  bloco(28, (v) => {
    v.setUint16(0, 1, true);
    v.setUint16(2, 24, true);
    v.setBigUint64(4, BigInt(conteudo.length), true);
    v.setBigUint64(12, BigInt(dados.length), true);
    v.setBigUint64(20, 0n, true);
  });
  const fimCentral = partes.reduce((s, p) => s + p.length, 0);
  bloco(56, (v) => {
    v.setUint32(0, 0x06064b50, true);
    v.setBigUint64(4, 44n, true);
    v.setBigUint64(24, 1n, true);
    v.setBigUint64(32, 1n, true);
    v.setBigUint64(40, BigInt(fimCentral - inicioCentral), true);
    v.setBigUint64(48, BigInt(inicioCentral), true);
  });
  bloco(20, (v) => {
    v.setUint32(0, 0x07064b50, true);
    v.setBigUint64(8, BigInt(fimCentral), true);
    v.setUint32(16, 1, true);
  });
  bloco(22, (v) => {
    v.setUint32(0, 0x06054b50, true);
    v.setUint16(8, 0xffff, true);
    v.setUint16(10, 0xffff, true);
    v.setUint32(12, 0xffffffff, true);
    v.setUint32(16, 0xffffffff, true);
  });
  const total = partes.reduce((s, p) => s + p.length, 0);
  const zip = new Uint8Array(total);
  let p = 0;
  for (const parte of partes) {
    zip.set(parte, p);
    p += parte.length;
  }
  return zip;
}

describe("zip remoto", () => {
  it("lê uma entrada sem baixar o zip inteiro", async () => {
    const grande = new Uint8Array(200_000).map((_, i) => (i * 7919) % 251);
    const zip = zipSync({
      "grande.bin": [grande, { level: 0 }],
      "pasta/pequeno.csv": strToU8("Ano;Mês;Acessos\n2025;12;10\n"),
    });
    const pedidos: string[] = [];
    const remoto = await abrirZipRemoto("https://exemplo.gov.br/a.zip", {
      fetchImpl: servidorDeFaixas(zip, pedidos),
    });
    expect(remoto.entradas.map((e) => e.nome)).toEqual(["grande.bin", "pasta/pequeno.csv"]);
    expect(strFromU8(await remoto.ler("pasta/pequeno.csv"))).toBe("Ano;Mês;Acessos\n2025;12;10\n");
    // Todos os pedidos foram de faixas e, somados, menores que a outra entrada (200 KB).
    expect(pedidos.every((r) => r.startsWith("bytes="))).toBe(true);
    const baixado = pedidos
      .map((r) => r.slice(6).split("-").map(Number))
      .reduce((soma, [a, b]) => soma + Math.min(b!, zip.length - 1) - a! + 1, 0);
    expect(baixado).toBeLessThan(grande.length);
    expect(await remoto.ler("grande.bin")).toEqual(grande);
    await expect(remoto.ler("nao-existe.csv")).rejects.toThrow(/não está no zip/);
  });

  it("aceita o formato ZIP64 dos zips acima de 4 GB", async () => {
    const conteudo = strToU8("Ano;Mês;Acessos\n2025;12;270415590\n".repeat(50));
    const remoto = await abrirZipRemoto("https://exemplo.gov.br/b.zip", {
      fetchImpl: servidorDeFaixas(zip64("total.csv", conteudo)),
    });
    expect(remoto.entradas).toMatchObject([
      { nome: "total.csv", metodo: 8, tamanhoOriginal: conteudo.length, deslocamento: 0 },
    ]);
    expect(await remoto.ler("total.csv")).toEqual(conteudo);
  });

  it("recusa servidor que ignora o pedido de faixa", async () => {
    await expect(
      buscarFaixa("https://exemplo.gov.br/c.zip", 0, 0, {
        fetchImpl: (async () => new Response("tudo", { status: 200 })) as typeof fetch,
        tentativas: 1,
      }),
    ).rejects.toThrow(/faixa/);
  });
});
