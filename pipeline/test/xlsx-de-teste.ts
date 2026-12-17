// Monta planilhas .xlsx mínimas para os testes das fontes que leem arquivos do INEP.
import { strToU8, zipSync } from "fflate";

/** Monta um .xlsx mínimo com uma planilha por nome. */
export function xlsx(planilhas: Record<string, string>, compartilhadas: string[]): Uint8Array {
  const nomes = Object.keys(planilhas);
  const arquivos: Record<string, Uint8Array> = {
    "xl/workbook.xml": strToU8(
      `<workbook xmlns:r="r"><sheets>${nomes
        .map((n, i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
        .join("")}</sheets></workbook>`,
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      `<Relationships>${nomes
        .map((_, i) => `<Relationship Id="rId${i + 1}" Target="worksheets/sheet${i + 1}.xml"/>`)
        .join("")}</Relationships>`,
    ),
    "xl/sharedStrings.xml": strToU8(
      `<sst>${compartilhadas.map((s) => `<si><t>${s}</t></si>`).join("")}</sst>`,
    ),
  };
  nomes.forEach((n, i) => {
    arquivos[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(
      `<worksheet><sheetData>${planilhas[n]}</sheetData></worksheet>`,
    );
  });
  return zipSync(arquivos);
}

export const s = (ref: string, i: number) => `<c r="${ref}" t="s"><v>${i}</v></c>`;
export const n = (ref: string, v: number) => `<c r="${ref}"><v>${v}</v></c>`;
