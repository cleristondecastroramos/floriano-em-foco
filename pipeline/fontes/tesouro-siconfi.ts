// Tesouro Nacional — Siconfi: finanças públicas de Floriano.
//
// API de dados abertos do Siconfi (https://apidatalake.tesouro.gov.br/docs/siconfi/), sem
// autenticação. Licença ODbL, conferida em 17/12/2026 nos conjuntos "api-dca-entes" e
// "api-rreo-entes" do Tesouro Transparente (https://www.tesourotransparente.gov.br/ckan).
//   - DCA (Declaração de Contas Anuais), Anexo I-E "Despesas por Função": despesa liquidada
//     total (exceto intraorçamentárias) e das funções 10 Saúde, 12 Educação e 08 Assistência
//     Social. Floriano tem dados de 2015 em diante.
//   - RREO (Relatório Resumido da Execução Orçamentária) do 6º bimestre, Anexo 14
//     (demonstrativo simplificado): percentuais aplicados em saúde (ASPS), em educação (MDE) e
//     do FUNDEB na remuneração dos profissionais. Para Floriano, essas linhas só existem a
//     partir de 2023; os anos anteriores ficam para as fontes próprias (SIOPS e SIOPE).
// Valores em reais correntes, sem correção pela inflação.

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

export const CODIGO_FONTE = "tesouro_siconfi";
const ENTE = "2203909";
const API = "https://apidatalake.tesouro.gov.br/ords/siconfi/tt";

export const PRIMEIRO_ANO_DCA = 2015;
export const PRIMEIRO_ANO_RREO = 2023;

export const urlDca = (ano: number) =>
  `${API}/dca?an_exercicio=${ano}&id_ente=${ENTE}&no_anexo=${encodeURIComponent("DCA-Anexo I-E")}`;
export const urlRreo = (ano: number) =>
  `${API}/rreo?an_exercicio=${ano}&nr_periodo=6&co_tipo_demonstrativo=RREO` +
  `&no_anexo=${encodeURIComponent("RREO-Anexo 14")}&id_ente=${ENTE}`;

const LICENCA =
  "ODbL (Open Data Commons Open Database License). Contém dados do Siconfi/Tesouro Nacional; os dados derivados publicados aqui seguem a mesma licença.";

export const FONTE: Fonte = {
  codigo: CODIGO_FONTE,
  nome: "Siconfi (finanças públicas dos municípios)",
  orgao: "Tesouro Nacional",
  url: "https://siconfi.tesouro.gov.br/",
  licenca: LICENCA,
  periodicidade: "anual",
  descricao:
    "Despesa do município por função (Declaração de Contas Anuais) e percentuais mínimos aplicados em saúde e educação (Relatório Resumido da Execução Orçamentária), informados pela prefeitura ao Tesouro Nacional.",
};

// ---------------------------------------------------------------------------------------------
// Extração

const esquemaItem = z.object({
  exercicio: z.number().int(),
  cod_ibge: z.number().int(),
  conta: z.string(),
  cod_conta: z.string(),
  coluna: z.string(),
  valor: z.number().nullable(),
});
const esquemaResposta = z.object({
  items: z.array(z.looseObject(esquemaItem.shape)),
  hasMore: z.boolean(),
});

export type Item = z.infer<typeof esquemaItem>;
const esquemaEntrada = z.object({
  dca: z.record(z.string().regex(/^\d{4}$/), z.array(esquemaItem)),
  rreo: z.record(z.string().regex(/^\d{4}$/), z.array(esquemaItem)),
});
export type Entrada = z.infer<typeof esquemaEntrada>;

async function lerItens(url: string, fetchImpl: typeof fetch): Promise<Item[]> {
  const resposta = esquemaResposta.parse(await buscarJson(url, { fetchImpl }));
  // Um anexo de um município cabe numa página (limite de 5.000 linhas da API).
  if (resposta.hasMore) throw new Error(`resposta do Siconfi paginada, não esperada: ${url}`);
  return resposta.items.map((i) => esquemaItem.parse(i));
}

/** Baixa todos os exercícios até o ano corrente; exercícios ainda não entregues vêm vazios. */
export async function extrair(fetchImpl: typeof fetch = fetch): Promise<Entrada> {
  const ultimo = new Date().getFullYear();
  const entrada: Entrada = { dca: {}, rreo: {} };
  for (let ano = PRIMEIRO_ANO_DCA; ano <= ultimo; ano++) {
    entrada.dca[ano] = await lerItens(urlDca(ano), fetchImpl);
  }
  for (let ano = PRIMEIRO_ANO_RREO; ano <= ultimo; ano++) {
    entrada.rreo[ano] = await lerItens(urlRreo(ano), fetchImpl);
  }
  return entrada;
}

// ---------------------------------------------------------------------------------------------
// Transformação

const FUNCOES = [
  { conta: "10 - Saúde", chave: "saude", eixo: "saude", area: "saúde", ordem: 500 },
  { conta: "12 - Educação", chave: "educacao", eixo: "educacao", area: "educação", ordem: 500 },
  {
    conta: "08 - Assistência Social",
    chave: "assistencia",
    eixo: "assistencia_social",
    area: "assistência social",
    ordem: 500,
  },
] as const;

const MINIMOS = [
  {
    prefixo: "AplicacaoTotalDasDespesasComAcoesEServicosPublicosDeSaude",
    codigo: "tesouro_minimo_saude",
    minimo: 15,
    lei: "Lei Complementar 141/2012, art. 7º",
    eixo: "saude",
    nome: "Receita de impostos aplicada em saúde (mínimo de 15%)",
    descricao:
      "Parte da receita de impostos e transferências que a prefeitura aplicou em ações e serviços públicos de saúde. A lei exige pelo menos 15%.",
    ordem: 510,
  },
  {
    prefixo: "MinimoAnualDasReceitasDeImpostosNaManutencaoEDesenvolvimentoDoEnsino",
    codigo: "tesouro_minimo_educacao",
    minimo: 25,
    lei: "Constituição Federal, art. 212",
    eixo: "educacao",
    nome: "Receita de impostos aplicada em educação (mínimo de 25%)",
    descricao:
      "Parte da receita de impostos e transferências que a prefeitura aplicou na manutenção e no desenvolvimento do ensino. A Constituição exige pelo menos 25%.",
    ordem: 510,
  },
  {
    prefixo: "MinimoAnualDoFUNDEBNaRemuneracao",
    codigo: "tesouro_fundeb_remuneracao",
    minimo: 70,
    lei: "Lei 14.113/2020, art. 26",
    eixo: "educacao",
    nome: "FUNDEB usado na remuneração dos profissionais da educação (mínimo de 70%)",
    descricao:
      "Parte dos recursos do FUNDEB usada para pagar os profissionais da educação básica. A lei exige pelo menos 70%.",
    ordem: 520,
  },
] as const;

const normalizar = (s: string) => s.replace(/[()]/g, "").replace(/\s+/g, " ").trim();
const TOTAL = "Despesas Exceto Intraorçamentárias";
const AVISO_INFLACAO = "Valores em reais correntes, sem correção pela inflação.";

/** Valor único de uma conta numa coluna; ausente → undefined, repetido → erro. */
function valorDe(itens: Item[], conta: string, coluna: string, onde: string) {
  const achados = itens.filter((i) => normalizar(i.conta) === conta && i.coluna === coluna);
  if (achados.length > 1) throw new Error(`conta "${conta}" repetida em ${onde}`);
  return achados[0]?.valor ?? undefined;
}

const arredondar = (n: number, casas: number) => Number(n.toFixed(casas));

export function transformar(bruto: unknown): Lote {
  const entrada = esquemaEntrada.parse(bruto);
  const valores: Valor[] = [];
  const usados = new Set<string>();
  const ok = (indicador: string, ano: string, valor: number, observacao: string): Valor => {
    usados.add(indicador);
    return {
      indicador_codigo: indicador,
      territorio_codigo: ENTE,
      periodo: periodoAnual(ano),
      valor,
      situacao: "ok",
      observacao,
    };
  };

  for (const [ano, itens] of Object.entries(entrada.dca)) {
    if (itens.length === 0) continue; // exercício ainda não entregue: nada a gravar
    if (itens.some((i) => String(i.cod_ibge) !== ENTE || String(i.exercicio) !== ano)) {
      throw new Error(`a DCA ${ano} trouxe dados de outro ente ou exercício`);
    }
    const onde = `DCA ${ano}`;
    const total = valorDe(itens, TOTAL, "Despesas Liquidadas", onde);
    if (!total) throw new Error(`a ${onde} não tem a despesa liquidada total`);
    const fonte = `Siconfi/Tesouro Nacional, DCA ${ano} (Anexo I-E, despesa liquidada), licença ODbL. ${AVISO_INFLACAO}`;
    valores.push(ok("tesouro_despesa_total", ano, arredondar(total / 1e6, 2), fonte));
    for (const f of FUNCOES) {
      const gasto = valorDe(itens, f.conta, "Despesas Liquidadas", onde);
      if (gasto === undefined) {
        throw new Error(`a ${onde} não tem a função "${f.conta}"`);
      }
      valores.push(ok(`tesouro_despesa_${f.chave}`, ano, arredondar(gasto / 1e6, 2), fonte));
      valores.push(
        ok(
          `tesouro_despesa_${f.chave}_participacao`,
          ano,
          arredondar((100 * gasto) / total, 1),
          `Siconfi/Tesouro Nacional, DCA ${ano} (Anexo I-E, despesa liquidada), licença ODbL.`,
        ),
      );
    }
  }

  for (const [ano, itens] of Object.entries(entrada.rreo)) {
    if (itens.length === 0) continue; // 6º bimestre ainda não entregue
    for (const m of MINIMOS) {
      const linha = (coluna: string) => {
        const achados = itens.filter(
          (i) => i.cod_conta.startsWith(m.prefixo) && i.coluna === coluna,
        );
        if (achados.length !== 1) {
          throw new Error(
            `RREO ${ano}: esperava uma linha "${coluna}" para ${m.codigo}, achei ${achados.length}`,
          );
        }
        return achados[0]!.valor;
      };
      const aplicado = linha("% Aplicado Até o Bimestre");
      // O mínimo exibido vem da lei. O campo do relatório só confere: em 2025 Floriano informou
      // o mínimo da educação como 0,25 (fração) em vez de 25. Outro número interrompe a carga,
      // porque pode indicar um mínimo maior fixado na Lei Orgânica do município.
      const informado = linha("% Mínimo a Aplicar no Exercício");
      if (informado !== m.minimo && informado !== m.minimo / 100) {
        throw new Error(
          `RREO ${ano}: mínimo informado para ${m.codigo} (${informado}) difere do mínimo legal (${m.minimo}%)`,
        );
      }
      if (aplicado === null) throw new Error(`RREO ${ano}: percentual vazio em ${m.codigo}`);
      valores.push(
        ok(
          m.codigo,
          ano,
          aplicado,
          `Mínimo legal: ${m.minimo}% (${m.lei}). Siconfi/Tesouro Nacional, RREO do 6º bimestre de ${ano} (Anexo 14), licença ODbL.`,
        ),
      );
    }
  }

  if (valores.length === 0) throw new Error("o Siconfi não trouxe nenhum exercício de Floriano");

  const comum = {
    granularidade: "anual",
    nivel_territorial: "municipio",
  } as const;
  const LIMITACAO_DCA =
    "Valores informados pela prefeitura ao Tesouro e sujeitos a retificação. Despesa liquidada é a despesa já reconhecida (serviço prestado ou bem entregue), mesmo que ainda não paga. Valores em reais correntes, sem correção pela inflação: comparar anos distantes exige cuidado.";
  const todos: Indicador[] = [
    {
      ...comum,
      codigo: "tesouro_despesa_total",
      eixo: "contexto",
      nome: "Despesa total da prefeitura",
      descricao: "Quanto a prefeitura gastou no ano (despesa liquidada), em milhões de reais.",
      unidade: "milhões de reais",
      formula:
        "Despesas exceto intraorçamentárias, despesas liquidadas (DCA, Anexo I-E) ÷ 1.000.000.",
      como_ler:
        "Dá a escala do orçamento municipal e serve de base para a parte gasta com cada área.",
      limitacoes: LIMITACAO_DCA,
      casas_decimais: 1,
      ordem: 500,
    },
    ...FUNCOES.flatMap((f): Indicador[] => [
      {
        ...comum,
        codigo: `tesouro_despesa_${f.chave}_participacao`,
        eixo: f.eixo,
        nome: `Parte do orçamento gasta com ${f.area}`,
        descricao: `Quanto da despesa total da prefeitura foi para a função ${f.area}.`,
        unidade: "%",
        formula: `100 × despesa liquidada na função ${f.conta} ÷ despesa liquidada total exceto intraorçamentárias (DCA, Anexo I-E).`,
        como_ler: `Mostra o peso da ${f.area} nas contas do município. Não diz se o dinheiro foi bem usado, só quanto foi destinado.`,
        limitacoes:
          "Conta só a despesa classificada na função pela prefeitura; gastos de outras funções que beneficiam a área não entram. Valores informados ao Tesouro e sujeitos a retificação.",
        casas_decimais: 1,
        ordem: f.ordem,
      },
      {
        ...comum,
        codigo: `tesouro_despesa_${f.chave}`,
        eixo: f.eixo,
        nome: `Gasto da prefeitura com ${f.area}`,
        descricao: `Despesa liquidada na função ${f.area}, em milhões de reais.`,
        unidade: "milhões de reais",
        formula: `Despesa liquidada na função ${f.conta} (DCA, Anexo I-E) ÷ 1.000.000.`,
        como_ler:
          "Quanto o município gastou com a área no ano, incluindo recursos repassados pelo estado e pela União.",
        limitacoes: LIMITACAO_DCA,
        casas_decimais: 1,
        ordem: f.ordem + 5,
      },
    ]),
    ...MINIMOS.map((m): Indicador => ({
      ...comum,
      codigo: m.codigo,
      eixo: m.eixo,
      nome: m.nome,
      descricao: m.descricao,
      unidade: "%",
      formula: "Percentual aplicado até o 6º bimestre, como informado no RREO (Anexo 14).",
      como_ler: `O mínimo é de ${m.minimo}% (${m.lei}). Abaixo dele, o município descumpre a lei.`,
      limitacoes:
        "Percentual calculado e informado pela prefeitura; os tribunais de contas podem chegar a outro número ao julgar as contas. No Siconfi só há este dado a partir de 2023.",
      casas_decimais: 2,
      ordem: m.ordem,
    })),
  ];
  const indicadores = todos.filter((i) => usados.has(i.codigo));

  return validarLote({ fonte: FONTE, territorios: [], indicadores, valores });
}
