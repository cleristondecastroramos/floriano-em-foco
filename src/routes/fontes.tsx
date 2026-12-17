import { Link, createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";

import { EstadoCarregando, EstadoErro, EstadoVazio } from "@/components/estados";
import { CODIGO_GOATCOUNTER } from "@/lib/acessos";
import { fontesQueryOptions, formatarData } from "@/lib/indicadores";
import { metaDaPagina } from "@/lib/site";

const descricao =
  "De onde vêm os números do Floriano em Foco, com que frequência são atualizados e sob qual licença.";

export const Route = createFileRoute("/fontes")({
  loader: ({ context }) => context.queryClient.ensureQueryData(fontesQueryOptions()),
  head: () => metaDaPagina({ titulo: "Sobre os dados", descricao, caminho: "/fontes" }),
  pendingComponent: () => (
    <main id="conteudo" tabIndex={-1}>
      <EstadoCarregando mensagem="Carregando fontes…" />
    </main>
  ),
  errorComponent: ErroFontes,
  component: SobreOsDados,
});

function ErroFontes({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main id="conteudo" tabIndex={-1}>
      <EstadoErro
        titulo="Não foi possível carregar as fontes"
        aoTentarNovamente={() => {
          void router.invalidate();
          reset();
        }}
      />
    </main>
  );
}

function SobreOsDados() {
  const { data: fontes } = useSuspenseQuery(fontesQueryOptions());
  return (
    <main id="conteudo" tabIndex={-1} className="page">
      <header className="page-header">
        <p className="eyebrow">FLORIANO EM FOCO</p>
        <h1 className="page-title">Sobre os dados</h1>
        <p className="page-description">{descricao}</p>
      </header>

      <section className="reading" aria-labelledby="principios">
        <h2 id="principios">Como os dados são tratados</h2>
        <ul>
          <li>
            Todos os números vêm de fontes oficiais e públicas. Nenhum valor é estimado ou
            completado por este site.
          </li>
          <li>Só usamos dados agregados (totais e contagens). Nenhum dado identifica pessoas.</li>
          <li>
            Quando a fonte esconde um número por sigilo, ele aparece como{" "}
            <Link to="/glossario" hash="suprimido">
              suprimido
            </Link>
            ; quando não há número, como{" "}
            <Link to="/glossario" hash="indisponivel">
              indisponível
            </Link>
            . Nenhum dos dois é zero.
          </li>
          <li>Cada indicador tem uma página com a série histórica e um arquivo CSV para baixar.</li>
          {CODIGO_GOATCOUNTER && (
            <li>
              Contamos as visitas com o{" "}
              <a href="https://www.goatcounter.com" target="_blank" rel="noreferrer">
                GoatCounter
                <span className="sr-only"> (abre em nova aba)</span>
              </a>
              , ferramenta de código aberto que não usa cookies nem guarda dados pessoais. Só
              sabemos quantas vezes cada página foi vista.
            </li>
          )}
        </ul>
      </section>

      <p className="page-footer-note">
        Para ver se cada fonte está em dia, veja a <Link to="/situacao">situação dos dados</Link>.
      </p>

      <section aria-labelledby="lista-fontes">
        <h2 id="lista-fontes" className="section-title">
          Fontes
        </h2>
        {fontes.length === 0 ? (
          <EstadoVazio titulo="Nenhuma fonte publicada ainda" />
        ) : (
          <div className="source-list">
            {fontes.map((f) => (
              <article key={f.codigo} className="source-card">
                <h3>{f.nome}</h3>
                <p className="source-org">{f.orgao}</p>
                <p>{f.descricao}</p>
                <dl className="indicator-source">
                  <div>
                    <dt>Atualização na fonte:</dt>
                    <dd>{f.periodicidade}</dd>
                  </div>
                  <div>
                    <dt>Última carga neste site:</dt>
                    <dd>
                      {f.ultima_carga_em ? (
                        <time dateTime={f.ultima_carga_em}>{formatarData(f.ultima_carga_em)}</time>
                      ) : (
                        "ainda não carregada"
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Licença:</dt>
                    <dd>{f.licenca}</dd>
                  </div>
                  <div>
                    <dt>Endereço:</dt>
                    <dd>
                      <a href={f.url} target="_blank" rel="noreferrer">
                        {f.url}
                        <span className="sr-only"> (abre em nova aba)</span>
                      </a>
                    </dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
