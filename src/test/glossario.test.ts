import { describe, expect, it } from "vitest";

import { glossario, termosIps } from "@/lib/glossario";
import { IPS_PUBLICADO } from "@/lib/ips";

describe("glossário", () => {
  it("está em ordem alfabética e sem âncoras repetidas", () => {
    const termos = glossario.map((t) => t.termo);
    expect(termos).toEqual([...termos].sort((a, b) => a.localeCompare(b, "pt-BR")));
    expect(new Set(glossario.map((t) => t.id)).size).toBe(glossario.length);
  });

  it("explica os termos usados nos avisos de valor", () => {
    const ids = glossario.map((t) => t.id);
    expect(ids).toEqual(expect.arrayContaining(["suprimido", "indisponivel", "csv"]));
  });

  it("só mostra os termos do IPS quando o IPS for publicado", () => {
    expect(termosIps.map((t) => t.id)).toEqual(["farol", "ips"]);
    const temIps = glossario.some((t) => t.id === "ips");
    expect(temIps).toBe(IPS_PUBLICADO);
  });
});
