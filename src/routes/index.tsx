import {
  createFileRoute,
  useHydrated,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import * as Tabs from "@radix-ui/react-tabs";
import { BookOpen, HeartPulse, Info, Users } from "lucide-react";
import { z } from "zod";
import {
  eixos,
  filtrarIndicadores,
  indicadoresQueryOptions,
  normalizarEixo,
} from "@/lib/indicadores";

const descricao = "Indicadores de saúde, educação e assistência social de Floriano-PI.";

export const Route = createFileRoute("/")({
  validateSearch: z.object({ eixo: z.string().optional() }),
  loader: ({ context }) => context.queryClient.ensureQueryData(indicadoresQueryOptions()),
  head: () => ({
    meta: [
      { title: "Floriano em Foco" },
      { name: "description", content: descricao },
      { property: "og:title", content: "Floriano em Foco" },
      { property: "og:description", content: descricao },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  pendingComponent: () => <main className="status-page">Carregando indicadores…</main>,
  errorComponent: ErroIndicadores,
  notFoundComponent: () => <main className="status-page">Página não encontrada.</main>,
  component: Index,
});

function ErroIndicadores({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main className="status-page">
      <h1>Não foi possível carregar os indicadores.</h1>
      <button
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Tentar novamente
      </button>
    </main>
  );
}

function Index() {
  const hydrated = useHydrated();
  const { data: indicadores } = useSuspenseQuery(indicadoresQueryOptions());
  const { eixo } = Route.useSearch();
  const navigate = Route.useNavigate();
  const eixoAtivo = normalizarEixo(eixo);

  return (
    <main className="dashboard" aria-busy={!hydrated}>
      <header className="page-header">
        <p className="eyebrow">DADOS PÚBLICOS · FLORIANO, PI</p>
        <h1>
          Floriano <span>em Foco</span>
        </h1>
        <p className="page-description">
          Um olhar sobre a saúde, a educação e a assistência social do município.
        </p>
      </header>

      <div className="example-notice" role="note">
        <Info size={18} aria-hidden="true" />
        <p>
          Os indicadores abaixo são <strong>dados fictícios de exemplo</strong>, não dados oficiais.
        </p>
      </div>

      <Tabs.Root
        value={eixoAtivo}
        onValueChange={(value) => {
          void navigate({ to: ".", search: { eixo: value }, replace: true });
        }}
      >
        <Tabs.List className="axis-tabs" aria-label="Eixos dos indicadores">
          {eixos.map((item) => {
            const Icon =
              item.id === "saude" ? HeartPulse : item.id === "educacao" ? BookOpen : Users;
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
              <h2>{item.nome}</h2>
              <span>Indicadores do município</span>
            </div>
            <div className="indicator-grid">
              {filtrarIndicadores(indicadores, item.id).map((indicador) => (
                <article className="indicator-card" key={indicador.id}>
                  <div className="card-heading">
                    <h3>{indicador.nome}</h3>
                    <span className="year">{indicador.ano}</span>
                  </div>
                  <p className="indicator-value">
                    {indicador.valor.toLocaleString("pt-BR")}
                    <span>{indicador.unidade}</span>
                  </p>
                  <p className="indicator-source">
                    Fonte: <span>{indicador.fonte}</span>
                  </p>
                </article>
              ))}
            </div>
            {filtrarIndicadores(indicadores, item.id).length === 0 && (
              <p className="empty-state">Nenhum indicador disponível neste eixo.</p>
            )}
          </Tabs.Content>
        ))}
      </Tabs.Root>
    </main>
  );
}
