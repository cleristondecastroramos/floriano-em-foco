import { Link, createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";

import { EstadoCarregando, EstadoErro, EstadoVazio } from "@/components/estados";
import { CODIGO_GOATCOUNTER } from "@/lib/acessos";
import { fontesQueryOptions, formatarData } from "@/lib/indicadores";
import { malha } from "@/lib/mapa";
import { CONTATO, metaDaPagina } from "@/lib/site";
import { Trilha } from "@/components/trilha";

const descricao =
  "De onde vêm os números do Dados Públicos Floriano/PI, com que frequência são atualizados e sob qual licença.";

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
      <Trilha passos={[{ rotulo: "Início", to: "/" }, { rotulo: "Sobre os dados" }]} />
      <header className="page-header">
        <p className="eyebrow">Dados Públicos Floriano/PI</p>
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

      <section aria-labelledby="fontes-mapa">
        <h2 id="fontes-mapa" className="section-title">
          Fontes do mapa
        </h2>
        <div className="source-list">
          <article className="source-card">
            <h3>Malha de setores censitários do Censo 2022</h3>
            <p className="source-org">IBGE</p>
            <p>
              Limites dos bairros, da área urbana e rural e dos setores censitários usados no{" "}
              <Link to="/mapa">mapa</Link>. Só desenho, sem números. Detalhes em{" "}
              <Link to="/metodologia" hash="mapa">
                Metodologia
              </Link>
              .
            </p>
            <dl className="indicator-source">
              <div>
                <dt>Publicação do arquivo:</dt>
                <dd>
                  <time dateTime={malha.publicadaEm}>
                    {malha.publicadaEm.split("-").reverse().join("/")}
                  </time>
                </dd>
              </div>
              <div>
                <dt>Licença:</dt>
                <dd>Dado público do IBGE; cite a fonte.</dd>
              </div>
              <div>
                <dt>Endereço:</dt>
                <dd>
                  <a href={malha.url} target="_blank" rel="noreferrer">
                    {malha.url}
                    <span className="sr-only"> (abre em nova aba)</span>
                  </a>
                </dd>
              </div>
            </dl>
          </article>
          <article className="source-card">
            <h3>Mapa de fundo</h3>
            <p className="source-org">Colaboradores do OpenStreetMap</p>
            <p>
              Ruas, rios e nomes de lugares no fundo do mapa, servidos pela Fundação OpenStreetMap
              conforme a política de uso dela.
            </p>
            <dl className="indicator-source">
              <div>
                <dt>Licença:</dt>
                <dd>Open Database License (ODbL), com atribuição.</dd>
              </div>
              <div>
                <dt>Endereço:</dt>
                <dd>
                  <a
                    href="https://www.openstreetmap.org/copyright"
                    target="_blank"
                    rel="noreferrer"
                  >
                    https://www.openstreetmap.org/copyright
                    <span className="sr-only"> (abre em nova aba)</span>
                  </a>
                </dd>
              </div>
            </dl>
          </article>
        </div>
      </section>

      <section className="reading" aria-labelledby="projeto">
        <h2 id="projeto">O projeto</h2>
        <p>
          Projeto de extensão da Universidade Federal do Piauí (UFPI), Curso Superior de Tecnologia
          em Gestão de Dados, Polo de Floriano. Contato: {CONTATO}.
        </p>
        <p className="nota-historica">
          Nota histórica: o projeto de extensão começou com o nome Floriano em Foco.
        </p>
      </section>
    </main>
  );
}
