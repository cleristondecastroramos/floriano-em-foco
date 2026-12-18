import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

import { COR_DO_TEMA_DO_NAVEGADOR } from "@/lib/site";

/** Lê src/design/tokens.css e devolve as variáveis com valor hexadecimal. */
const css = readFileSync("src/design/tokens.css", "utf8");
const tokens = Object.fromEntries(
  [...css.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]+)\s*;/g)].map((m) => [m[1], m[2]?.toLowerCase()]),
) as Record<string, string>;

function cor(nome: string) {
  const valor = tokens[nome];
  if (!valor) throw new Error(`token --${nome} não encontrado`);
  return valor;
}

function luminancia(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a: string, b: string) {
  const [claro, escuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x) as [number, number];
  return (claro + 0.05) / (escuro + 0.05);
}

const FUNDOS_CLAROS = ["cor-papel", "cor-papel-2", "cor-branco", "cor-principal-claro"];

describe("tokens de cor", () => {
  it("todas as cores são hexadecimais de seis dígitos", () => {
    for (const [nome, valor] of Object.entries(tokens)) {
      expect(valor, nome).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it.each([
    "cor-tinta",
    "cor-tinta-2",
    "cor-principal",
    "cor-destaque",
    "cor-erro",
    "cor-alerta",
    "cor-sucesso",
  ])("texto %s tem contraste de pelo menos 4,5:1 sobre todos os fundos claros", (texto) => {
    for (const fundo of FUNDOS_CLAROS) {
      expect(contraste(cor(texto), cor(fundo)), `${texto} sobre ${fundo}`).toBeGreaterThanOrEqual(
        4.5,
      );
    }
  });

  it.each([
    ["cor-sobre-principal", "cor-principal"],
    ["cor-sobre-principal", "cor-principal-escuro"],
    ["cor-tinta", "cor-destaque-claro"],
    ["cor-destaque", "cor-destaque-claro"],
    ["cor-sucesso", "cor-sucesso-fundo"],
    ["cor-alerta", "cor-alerta-fundo"],
    ["cor-erro", "cor-erro-fundo"],
    ["cor-rodape-texto", "cor-rodape-fundo"],
    ["cor-rodape-secundario", "cor-rodape-fundo"],
    ["cor-rodape-link", "cor-rodape-fundo"],
    ["cor-papel", "cor-tinta"],
  ])("texto %s sobre %s tem pelo menos 4,5:1", (texto, fundo) => {
    expect(contraste(cor(texto), cor(fundo))).toBeGreaterThanOrEqual(4.5);
  });

  it("o foco tem pelo menos 3:1 sobre os fundos claros e sobre o rodapé", () => {
    for (const fundo of FUNDOS_CLAROS) {
      expect(contraste(cor("foco-cor"), cor(fundo))).toBeGreaterThanOrEqual(3);
    }
    expect(contraste(cor("foco-cor-sobre-escuro"), cor("cor-rodape-fundo"))).toBeGreaterThanOrEqual(
      3,
    );
  });

  it("as nove cores de tema têm pelo menos 3:1 sobre os fundos claros", () => {
    const temas = Object.keys(tokens).filter((n) => n.startsWith("eixo-"));
    expect(temas).toHaveLength(9);
    for (const tema of temas) {
      for (const fundo of FUNDOS_CLAROS) {
        expect(contraste(cor(tema), cor(fundo)), `${tema} sobre ${fundo}`).toBeGreaterThanOrEqual(
          3,
        );
      }
    }
  });

  it("a cor do tema do navegador é o papel", () => {
    expect(COR_DO_TEMA_DO_NAVEGADOR).toBe(cor("cor-papel"));
  });
});

/** Arquivos que podem ter cor literal, cada um com o motivo. */
const EXCECOES = new Map([
  ["src/design/tokens.css", "o arquivo de tokens"],
  ["src/lib/site.ts", "theme-color do navegador exige valor literal (conferido acima)"],
  ["src/lib/error-page.ts", "página de erro de último recurso, sem a folha de estilo"],
  ["src/features/mapa/cores.ts", "o Leaflet desenha em SVG com atributos, que não leem var()"],
]);

function arquivos(pasta: string): string[] {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = join(pasta, nome);
    return statSync(caminho).isDirectory() ? arquivos(caminho) : [caminho];
  });
}

describe("tokens em um único arquivo", () => {
  it("nenhum outro estilo ou componente define cor literal", () => {
    const comCor = arquivos("src")
      .map((c) => relative(".", c).split(sep).join("/"))
      .filter((c) => /\.(css|tsx?)$/.test(c) && !c.startsWith("src/test/") && !EXCECOES.has(c))
      .filter((c) => c !== "src/routeTree.gen.ts")
      .filter((c) =>
        /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|\b(oklch|rgba?|hsla?)\(/.test(readFileSync(c, "utf8")),
      );
    expect(comCor).toEqual([]);
  });
});
