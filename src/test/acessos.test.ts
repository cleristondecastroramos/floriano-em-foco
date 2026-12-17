import { describe, expect, it } from "vitest";

import { deveMedir, enderecoDeContagem } from "@/lib/acessos";

describe("medição de acessos", () => {
  it("monta o endereço de contagem só para códigos válidos", () => {
    expect(enderecoDeContagem("floriano-em-foco")).toBe(
      "https://floriano-em-foco.goatcounter.com/count",
    );
    expect(enderecoDeContagem("")).toBeNull();
    expect(enderecoDeContagem("x.evil.com/")).toBeNull();
  });

  it("mede só no endereço público", () => {
    expect(deveMedir("floriano-em-foco.vercel.app", "floriano-em-foco")).toBe(true);
    expect(deveMedir("localhost", "floriano-em-foco")).toBe(false);
    expect(deveMedir("floriano-em-fo-git-x.vercel.app", "floriano-em-foco")).toBe(false);
    expect(deveMedir("floriano-em-foco.vercel.app", "")).toBe(false);
  });
});
