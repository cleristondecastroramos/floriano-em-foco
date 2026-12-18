import {
  Link,
  createFileRoute,
  notFound,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";

import { EstadoCarregando, EstadoErro } from "@/components/estados";
import { CitacaoIps } from "@/features/ips/citacao";
import { AvisoComparabilidade } from "@/features/ips/aviso";
import { LegendaFarol, SeloFarol } from "@/features/ips/farol";
import { comUnidade, formatarData, formatarValor, ipsQueryOptions } from "@/lib/indicadores";
import {
  EDICOES_IPS,
  IPS_PUBLICADO,
  grupoDeComparacao,
  montarArvoreIps,
  normalizarEdicao,
  urlDoScorecard,
  type NoIps,
} from "@/lib/ips";
import { metaDaPagina } from "@/lib/site";

const descricao =
  "Índice de Progresso Social (IPS Brasil) de Floriano-PI: nota geral, dimensões, componentes e indicadores de cada edição, com o farol de desempenho.";

export const Route = createFileRoute("/ips")({
  // Validação sem zod: este arquivo vai para o navegador.
  // Validação sem zod: este arquivo vai para o navegador. O ano fica como número na URL
  // (?edicao=2024); como texto, o roteador o escreveria entre aspas.
  validateSearch: (search: Record<string, unknown>): { edicao?: number } => {
    const edicao = Number(search["edicao"]);
    return Number.isInteger(edicao) ? { edicao } : {};
  },
  loader: async ({ context }) => {
    // Enquanto a licença dos dados não for confirmada, a página não existe.
    if (!IPS_PUBLICADO) throw notFound();
    const dados = await context.queryClient.ensureQueryData(ipsQueryOptions());
    if (!dados || dados.valores.length === 0) throw notFound();
  },
  head: () =>
    metaDaPagina({ titulo: "Índice de Progresso Social (IPS)", descricao, caminho: "/ips" }),
  pendingComponent: () => (
    <main id="conteudo" tabIndex={-1}>
      <EstadoCarregando mensagem="Carregando o IPS…" />
    </main>
  ),
  errorComponent: ErroIps,
  component: PaginaIps,
});

function ErroIps({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main id="conteudo" tabIndex={-1}>
      <EstadoErro
        titulo="Não foi possível carregar o IPS"
        aoTentarNovamente={() => {
          void router.invalidate();
          reset();
        }}
      />
    </main>
  );
}

function textoDoValor(no: NoIps) {
  if (!no.valor) return "Sem dado nesta edição";
  const texto = formatarValor({
    valor: no.valor.valor,
    situacao: no.valor.situacao,
    casas_decimais: no.casas_decimais,
  });
  return no.valor.situacao === "ok" ? comUnidade(texto, no.unidade) : texto;
}

function PaginaIps() {
  const { data } = useSuspenseQuery(ipsQueryOptions());
  const { edicao } = Route.useSearch();
  const ano = normalizarEdicao(edicao === undefined ? undefined : String(edicao));
  const arvore = data ? montarArvoreIps(data.itens, data.valores, ano) : null;
  if (!arvore?.valor) return null;
  const relatorio = EDICOES_IPS.find((e) => e.ano === ano)?.relatorio;

  return (
    <main id="conteudo" tabIndex={-1} className="page">
      <Link to="/" search={{ eixo: "contexto" }} className="back-link">
        <ArrowLeft size={16} aria-hidden="true" />
        Voltar aos indicadores
      </Link>

      <header className="page-header">
        <p className="eyebrow">CONTEXTO DO MUNICÍPIO · FLORIANO, PI</p>
        <h1 className="page-title">Índice de Progresso Social (IPS)</h1>
        <p className="page-description">
          O IPS Brasil mede a qualidade de vida nos municípios só com resultados sociais e
          ambientais (sem renda), em três dimensões: necessidades humanas básicas, fundamentos do
          bem-estar e oportunidades. Cada nota vai de 0 a 100.
        </p>
      </header>

      <AvisoComparabilidade />

      <nav aria-label="Edição do IPS Brasil" className="ips-edicoes">
        <span>Edição:</span>
        <ul>
          {EDICOES_IPS.map((e) => (
            <li key={e.ano}>
              <Link
                to="/ips"
                search={{ edicao: Number(e.ano) }}
                aria-current={e.ano === ano ? "page" : undefined}
                className={e.ano === ano ? "ativa" : undefined}
              >
                {e.ano}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <section className="highlight" aria-labelledby="nota-geral">
        <h2 id="nota-geral" className="highlight-label">
          Nota geral de Floriano no IPS Brasil {ano}
        </h2>
        <p className="indicator-value">
          {formatarValor({
            valor: arvore.valor.valor,
            situacao: arvore.valor.situacao,
            casas_decimais: arvore.casas_decimais,
          })}
          <span>de 100</span>
        </p>
        <p>
          <SeloFarol farol={arvore.valor.farol} />
        </p>
        <dl className="indicator-source">
          <div>
            <dt>Fonte:</dt>
            <dd>
              <a href={urlDoScorecard(ano)} target="_blank" rel="noreferrer">
                IPS Brasil {ano}
                <span className="sr-only"> (abre em nova aba)</span>
              </a>
              {relatorio && (
                <>
                  {" · "}
                  <a href={relatorio} target="_blank" rel="noreferrer">
                    relatório metodológico
                    <span className="sr-only"> (abre em nova aba)</span>
                  </a>
                </>
              )}
            </dd>
          </div>
          <div>
            <dt>Atualizado em:</dt>
            <dd>
              <time dateTime={arvore.valor.atualizado_em}>
                {formatarData(arvore.valor.atualizado_em)}
              </time>
            </dd>
          </div>
        </dl>
      </section>

      <LegendaFarol grupo={grupoDeComparacao(arvore.valor.observacao)} />

      {arvore.filhos.map((dimensao) => (
        <section key={dimensao.codigo} aria-labelledby={dimensao.codigo} className="ips-dimensao">
          <div className="section-heading">
            <h2 id={dimensao.codigo}>{dimensao.nome}</h2>
            <span className="ips-nota">
              {textoDoValor(dimensao)} <SeloFarol farol={dimensao.valor?.farol} />
            </span>
          </div>
          {dimensao.filhos.map((componente) => (
            <div key={componente.codigo} className="ips-componente">
              <h3>
                <Link to="/indicadores/$codigo" params={{ codigo: componente.codigo }}>
                  {componente.nome}
                </Link>
              </h3>
              <p className="ips-nota">
                {textoDoValor(componente)} <SeloFarol farol={componente.valor?.farol} />
              </p>
              <div
                className="table-wrapper"
                role="region"
                aria-label={`Indicadores de ${componente.nome}, IPS Brasil ${ano}`}
                tabIndex={0}
              >
                <table className="data-table">
                  <caption className="sr-only">
                    Indicadores de {componente.nome}, IPS Brasil {ano}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Indicador</th>
                      <th scope="col" className="numeric">
                        Valor
                      </th>
                      <th scope="col">Farol</th>
                    </tr>
                  </thead>
                  <tbody>
                    {componente.filhos.map((indicador) => (
                      <tr key={indicador.codigo}>
                        <th scope="row">
                          <Link to="/indicadores/$codigo" params={{ codigo: indicador.codigo }}>
                            {indicador.nome}
                          </Link>
                        </th>
                        <td className="numeric">{textoDoValor(indicador)}</td>
                        <td>
                          <SeloFarol farol={indicador.valor?.farol} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </section>
      ))}

      <section aria-labelledby="sobre-ips" className="reading">
        <h2 id="sobre-ips">Sobre estes dados</h2>
        <p>
          <CitacaoIps edicoes={ano} /> Os valores vêm da exportação em CSV do portal do IPS Brasil;
          o farol foi lido na página de Floriano no portal, que não o publica em arquivo. Cada
          edição usa dados de anos anteriores, informados no relatório metodológico. Alguns valores
          aparecem como indisponíveis porque a unidade publicada não confere com a do relatório.
        </p>
        <p>
          Veja também a <Link to="/metodologia">metodologia</Link>, o{" "}
          <Link to="/glossario">glossário</Link> e <Link to="/fontes">Sobre os dados</Link>.
        </p>
      </section>
    </main>
  );
}
