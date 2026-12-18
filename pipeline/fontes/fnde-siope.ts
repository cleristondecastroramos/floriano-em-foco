// FNDE — SIOPE: aplicação mínima em educação declarada por Floriano.
//
// Dados abertos do FNDE (dados.gov.br, "Sistema de Informações sobre Orçamentos Públicos em
// Educação (SIOPE)", licença Open Data Commons Open Database License — ODbL), conferidos em
// 18/12/2026 no serviço OData oficial (plataforma Olinda):
//   https://www.fnde.gov.br/olinda-ide/servico/DADOS_ABERTOS_SIOPE/versao/v1/odata
//   - Função Indicadores_Siope(Ano_Consulta, Num_Peri, Sig_UF), filtrada no servidor pelo
//     município (COD_MUNI = 220390, o código IBGE sem o dígito verificador) e pelo indicador.
//   - Até 2016 a declaração era anual (período 1). De 2017 em diante é bimestral e o 6º bimestre
//     fecha o ano. Só entram anos fechados.
//   - Os indicadores são os calculados pelo próprio FNDE a partir do que o município declara;
//     não recalculamos nada.
//   - 1.1: % das receitas de impostos e transferências aplicado em manutenção e desenvolvimento do
//     ensino (MDE), mínimo de 25% (Constituição, art. 212).
//   - 1.2: % do Fundeb aplicado na remuneração: até 2020, dos profissionais do magistério (mínimo
//     de 60%); de 2021 em diante, de todos os profissionais da educação (mínimo de 70%, novo Fundeb).
// A ODbL pede citar a fonte e manter a mesma licença nas bases derivadas: isso fica dito na fonte.
import { z } from "zod";

import { buscarJson } from "../http.ts";
import {
  periodoAnual,
  validarLote,
  type Fonte,
  type Indicador,
  type Lote,
  type Valor,
} from "../lote.ts";

export const CODIGO_FONTE = "fnde_siope";
const MUNICIPIO = "2203909";
const MUNICIPIO_SIOPE = 220390;
export const PRIMEIRO_ANO = 2008;
const ULTIMO_ANO_ANUAL = 2016;

const SERVICO = "https://www.fnde.gov.br/olinda-ide/servico/DADOS_ABERTOS_SIOPE/versao/v1/odata";

/** Período que fecha o ano: anual até 2016, 6º bimestre depois. */
export const periodoDoAno = (ano: number) => (ano <= ULTIMO_ANO_ANUAL ? 1 : 6);

export function urlDoAno(ano: number): string {
  const filtro = `COD_MUNI eq ${MUNICIPIO_SIOPE} and (COD_EXIB eq '1.1' or COD_EXIB eq '1.2')`;
  return (
    `${SERVICO}/Indicadores_Siope(Ano_Consulta=@Ano_Consulta,Num_Peri=@Num_Peri,Sig_UF=@Sig_UF)` +
    `?@Ano_Consulta=${ano}&@Num_Peri=${periodoDoAno(ano)}&@Sig_UF='PI'` +
    `&$filter=${encodeURIComponent(filtro)}&$format=json`
  );
}

export const FONTE: Fonte = {
  codigo: CODIGO_FONTE,
  nome: "FNDE — SIOPE (Sistema de Informações sobre Orçamentos Públicos em Educação)",
  orgao: "Fundo Nacional de Desenvolvimento da Educação (FNDE)",
  url: "https://dados.gov.br/dados/conjuntos-dados/sistema-de-informacoes-sobre-orcamentos-publicos-em-educacao-siope",
  licenca:
    "Open Data Commons Open Database License (ODbL): cite o FNDE; bases derivadas destes valores seguem a mesma licença",
  periodicidade: "anual (até 2016) e bimestral (de 2017 em diante); usamos o ano fechado",
  descricao:
    "Indicadores calculados pelo FNDE a partir das receitas e despesas com educação que o município declara.",
};

// ---------------------------------------------------------------------------------------------
// Extração

const esquemaResposta = z.object({
  value: z.array(
    z.object({
      NUM_ANO: z.number(),
      NUM_PERI: z.number(),
      COD_MUNI: z.number(),
      COD_EXIB: z.string(),
      NOM_INDI: z.string(),
      VAL_INDI: z.string(),
    }),
  ),
});

const esquemaAno = z.object({
  periodo: z.number(),
  indicadores: z.partialRecord(
    z.enum(["1.1", "1.2"]),
    z.object({ nome: z.string(), valor: z.string() }),
  ),
});
const esquemaEntrada = z.record(z.string().regex(/^\d{4}$/), esquemaAno);
export type Entrada = z.infer<typeof esquemaEntrada>;

type Buscar = (url: string) => Promise<unknown>;

export async function extrair(
  buscar: Buscar = (url) => buscarJson(url),
  hoje: Date = new Date(),
): Promise<Entrada> {
  const ultimo = hoje.getFullYear() - 1;
  const entrada: Entrada = {};
  for (let ano = PRIMEIRO_ANO; ano <= ultimo; ano++) {
    const { value } = esquemaResposta.parse(await buscar(urlDoAno(ano)));
    const indicadores: Entrada[string]["indicadores"] = {};
    for (const linha of value) {
      if (
        linha.NUM_ANO !== ano ||
        linha.NUM_PERI !== periodoDoAno(ano) ||
        linha.COD_MUNI !== MUNICIPIO_SIOPE
      ) {
        throw new Error(
          `SIOPE ${ano}: o serviço devolveu linha de outro ano, período ou município`,
        );
      }
      if (linha.COD_EXIB !== "1.1" && linha.COD_EXIB !== "1.2") continue;
      if (indicadores[linha.COD_EXIB])
        throw new Error(`SIOPE ${ano}: indicador ${linha.COD_EXIB} repetido`);
      indicadores[linha.COD_EXIB] = { nome: linha.NOM_INDI, valor: linha.VAL_INDI };
    }
    // Um ano sem nenhuma linha é um ano sem declaração (ou, no último, ainda não fechado).
    if (Object.keys(indicadores).length || ano !== ultimo) {
      entrada[String(ano)] = { periodo: periodoDoAno(ano), indicadores };
    }
  }
  return entrada;
}

// ---------------------------------------------------------------------------------------------
// Transformação

type Definicao = Omit<Indicador, "eixo" | "granularidade" | "nivel_territorial">;

const LIMITE =
  "É o que a prefeitura declara ao FNDE no SIOPE; o FNDE calcula o indicador a partir dessa declaração, que pode ser corrigida depois. O Tribunal de Contas pode chegar a um percentual diferente ao julgar as contas.";

type Codigo = "1.1" | "1.2";

/** Indicador do SIOPE e o trecho que o nome oficial tem de conter, para conferir que é o mesmo. */
const INDICADORES_SIOPE: Record<Codigo, { definicao: Definicao; nomeContem: RegExp }> = {
  "1.1": {
    nomeContem:
      /receitas de impostos e transferências vinculadas à educação em MDE \(mínimo (de )?25%/,
    definicao: {
      codigo: "siope_mde",
      nome: "Receita de impostos aplicada em educação (mínimo de 25%)",
      descricao:
        "Parte das receitas de impostos e transferências que a prefeitura aplicou na manutenção e desenvolvimento do ensino (MDE).",
      unidade: "%",
      formula:
        "Indicador 1.1 do SIOPE, calculado pelo FNDE: despesas com MDE ÷ receitas de impostos e transferências vinculadas à educação × 100, no ano fechado.",
      como_ler:
        "A Constituição (art. 212) exige que o município aplique pelo menos 25%. Abaixo disso, a prefeitura descumpriu o mínimo.",
      limitacoes: LIMITE,
      casas_decimais: 2,
      ordem: 510,
    },
  },
  "1.2": {
    nomeContem: /FUNDEB na remuneração dos profissionais/,
    definicao: {
      codigo: "siope_fundeb_remuneracao",
      nome: "Fundeb usado na remuneração dos profissionais da educação",
      descricao:
        "Parte dos recursos do Fundeb que a prefeitura usou para pagar os profissionais da educação.",
      unidade: "%",
      formula:
        "Indicador 1.2 do SIOPE, calculado pelo FNDE: despesas com remuneração pagas com o Fundeb ÷ recursos do Fundeb × 100, no ano fechado.",
      como_ler:
        "O mínimo mudou em 2021: até 2020, 60% para os profissionais do magistério; de 2021 em diante, 70% para todos os profissionais da educação básica (novo Fundeb). Abaixo do mínimo do ano, a prefeitura descumpriu a regra.",
      limitacoes: `${LIMITE} A regra e quem conta como profissional mudaram em 2021, então anos antes e depois não são exatamente comparáveis.`,
      casas_decimais: 2,
      ordem: 520,
    },
  },
};

export function transformar(bruto: unknown): Lote {
  const entrada = esquemaEntrada.parse(bruto);
  const anos = Object.keys(entrada).sort();
  if (!anos.length) throw new Error("nenhum ano do SIOPE na entrada");
  const valores: Valor[] = [];
  for (const ano of anos) {
    const { periodo, indicadores } = entrada[ano]!;
    const quando =
      periodo === 1 ? `declaração anual de ${ano}` : `6º bimestre de ${ano} (ano fechado)`;
    for (const codigo of ["1.1", "1.2"] as const) {
      const { definicao, nomeContem } = INDICADORES_SIOPE[codigo];
      const lido = indicadores[codigo];
      const base = {
        indicador_codigo: definicao.codigo,
        territorio_codigo: MUNICIPIO,
        periodo: periodoAnual(ano),
      };
      if (!lido) {
        valores.push({
          ...base,
          valor: null,
          situacao: "indisponivel",
          observacao: `Sem o indicador ${codigo} de Floriano no SIOPE para ${ano}.`,
        });
        continue;
      }
      if (!nomeContem.test(lido.nome)) {
        throw new Error(`SIOPE ${ano}: o indicador ${codigo} mudou de nome ("${lido.nome}")`);
      }
      const valor = Number(lido.valor);
      if (!/^\d+(\.\d+)?$/.test(lido.valor) || !Number.isFinite(valor)) {
        throw new Error(
          `SIOPE ${ano}: valor "${lido.valor}" do indicador ${codigo} não é um percentual`,
        );
      }
      valores.push({
        ...base,
        valor,
        situacao: "ok",
        observacao: `SIOPE, indicador ${codigo}, ${quando}: "${lido.nome}".`,
      });
    }
  }

  return validarLote({
    fonte: FONTE,
    territorios: [],
    indicadores: Object.values(INDICADORES_SIOPE).map(({ definicao }) => ({
      ...definicao,
      eixo: "educacao",
      granularidade: "anual",
      nivel_territorial: "municipio",
    })),
    valores,
  });
}
