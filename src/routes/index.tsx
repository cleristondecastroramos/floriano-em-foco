import {
  Link,
  createFileRoute,
  useHydrated,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import * as Tabs from "@radix-ui/react-tabs";
import {
  BookOpen,
  Briefcase,
  Compass,
  Droplets,
  HeartPulse,
  Info,
  Leaf,
  MapPin,
  Users,
  Vote,
  Wifi,
} from "lucide-react";
import {
  eixos,
  filtrarIndicadores,
  formatarPeriodo,
  formatarValor,
  indicadoresQueryOptions,
  nomeDoEixo,
  normalizarEixo,
  type Eixo,
  temDadosDeExemplo,
} from "@/lib/indicadores";
import { CartaoIndicador } from "@/components/cartao-indicador";
import { IPS_PUBLICADO } from "@/lib/ips";

const icones: Record<Eixo, typeof Users> = {
  saude: HeartPulse,
  educacao: BookOpen,
  assistencia_social: Users,
  economia: Briefcase,
  saneamento: Droplets,
  meio_ambiente: Leaf,
  conectividade: Wifi,
  participacao: Vote,
  contexto: MapPin,
};
import { EstadoCarregando, EstadoErro, EstadoVazio } from "@/components/estados";
import { metaDaPagina } from "@/lib/site";

const descricao =
  "Indicadores de saúde, educação, assistência social, economia, saneamento, meio ambiente, conectividade e participação eleitoral de Floriano-PI.";

export const Route = createFileRoute("/")({
  // Validação sem zod: este arquivo vai para o navegador e o zod pesaria no pacote.
  validateSearch: (search: Record<string, unknown>): { eixo?: string } =>
    typeof search["eixo"] === "string" ? { eixo: search["eixo"] } : {},
  loader: ({ context }) => context.queryClient.ensureQueryData(indicadoresQueryOptions()),
  head: () => metaDaPagina({ titulo: "Floriano em Foco", descricao, caminho: "/" }),
  pendingComponent: () => (
    <main id="conteudo" tabIndex={-1}>
      <EstadoCarregando mensagem="Carregando indicadores…" />
    </main>
  ),
  errorComponent: ErroIndicadores,
  component: Index,
});

function ErroIndicadores({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main id="conteudo" tabIndex={-1}>
      <EstadoErro
        titulo="Não foi possível carregar os indicadores"
        aoTentarNovamente={() => {
          void router.invalidate();
          reset();
        }}
      />
    </main>
  );
}

function Index() {
  const hydrated = useHydrated();
  const { data: indicadores } = useSuspenseQuery(indicadoresQueryOptions());
  const { eixo } = Route.useSearch();
  const navigate = Route.useNavigate();
  const eixoAtivo = normalizarEixo(eixo);
  const populacao = indicadores.find((i) => i.indicador_codigo === "populacao_estimada");

  return (
    <main id="conteudo" tabIndex={-1} className="dashboard" aria-busy={!hydrated}>
      <header className="page-header">
        <p className="eyebrow">DADOS PÚBLICOS · FLORIANO, PI</p>
        <h1>
          Floriano <span>em Foco</span>
        </h1>
        <p className="page-description">
          Um olhar sobre a saúde, a educação, a assistência social, a economia, o saneamento, o meio
          ambiente, a conectividade e a participação eleitoral do município.
        </p>
        {populacao && (
          <p className="context-strip">
            População estimada:{" "}
            <strong>
              {formatarValor(populacao)} {populacao.situacao === "ok" && populacao.unidade}
            </strong>{" "}
            em {formatarPeriodo(populacao.periodo, populacao.granularidade)} (
            {populacao.fonte_orgao}
            ).{" "}
            <Link to="/indicadores/$codigo" params={{ codigo: populacao.indicador_codigo }}>
              Ver série histórica
            </Link>
          </p>
        )}
      </header>

      {temDadosDeExemplo(indicadores) && (
        <div className="example-notice" role="note">
          <Info size={18} aria-hidden="true" />
          <p>
            Os indicadores marcados como exemplo são <strong>dados fictícios</strong>, não dados
            oficiais.
          </p>
        </div>
      )}

      <Tabs.Root
        value={eixoAtivo}
        onValueChange={(value) => {
          void navigate({ to: ".", search: { eixo: value }, replace: true });
        }}
      >
        <Tabs.List className="axis-tabs" aria-label="Eixos dos indicadores">
          {eixos.map((item) => {
            const Icon = icones[item.id];
            return (
              <Tabs.Trigger className="axis-tab" key={item.id} value={item.id}>
                <Icon size={18} aria-hidden="true" />
                <span>{item.nome}</span>
              </Tabs.Trigger>
            );
          })}
        </Tabs.List>

        {eixos.map((item) => (
          <Tabs.Content key={item.id} value={item.id} className="axis-content">
            <div className="section-heading">
              <h2>{nomeDoEixo(item.id)}</h2>
              <span>Indicadores do município</span>
            </div>
            {item.id === "contexto" && IPS_PUBLICADO && (
              <p className="context-strip">
                <Compass size={16} aria-hidden="true" /> Qualidade de vida comparada com outros
                municípios: <Link to="/ips">ver o Índice de Progresso Social (IPS Brasil)</Link>
              </p>
            )}
            <div className="indicator-grid">
              {filtrarIndicadores(indicadores, item.id).map((indicador) => (
                <CartaoIndicador key={indicador.indicador_codigo} indicador={indicador} />
              ))}
            </div>
            {filtrarIndicadores(indicadores, item.id).length === 0 && (
              <EstadoVazio titulo="Ainda não há dados publicados para este eixo">
                Os dados oficiais estão sendo preparados.
              </EstadoVazio>
            )}
          </Tabs.Content>
        ))}
      </Tabs.Root>
    </main>
  );
}
