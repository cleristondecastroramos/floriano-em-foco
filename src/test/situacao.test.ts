import { describe, expect, it } from "vitest";

import { avaliarSituacao, rotinas } from "@/lib/situacao";

const agora = new Date("2026-12-31T12:00:00Z");
const base = {
  codigo: "ms_cnes_estabelecimentos",
  ultima_carga_em: "2026-12-17T03:51:27Z",
  ultima_tentativa: { em: "2026-12-17T03:51:27Z", status: "sucesso" as const },
};

describe("situação das fontes", () => {
  it("fica em dia dentro do prazo e atrasada depois dele", () => {
    expect(avaliarSituacao(base, agora)).toBe("em_dia");
    expect(avaliarSituacao(base, new Date("2027-02-01T00:00:00Z"))).toBe("atrasada");
  });

  it("mostra a falha da última tentativa e a fonte nunca carregada", () => {
    expect(
      avaliarSituacao(
        { ...base, ultima_tentativa: { em: "2026-12-30T00:00:00Z", status: "falha" } },
        agora,
      ),
    ).toBe("falhou");
    expect(avaliarSituacao({ ...base, ultima_carga_em: null, ultima_tentativa: null }, agora)).toBe(
      "nunca_carregada",
    );
  });

  it("tem rotina para cada fonte implementada no pipeline", () => {
    expect(Object.keys(rotinas).sort()).toEqual([
      "anatel_acessos",
      "fnde_siope",
      "ibge_cempre",
      "ibge_censo_2022",
      "ibge_estimativas_populacao",
      "ibge_pam",
      "ibge_pib_municipios",
      "ibge_ppm",
      "inep_ideb",
      "inep_sinopse_educacao_basica",
      "inep_taxas_rendimento",
      "inpe_queimadas",
      "ips_brasil",
      "mapbiomas",
      "mds_misocial",
      "ms_cnes_estabelecimentos",
      "sinisa",
      "tesouro_siconfi",
      "tse_eleicoes",
    ]);
  });
});
