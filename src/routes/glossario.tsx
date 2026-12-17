import { Link, createFileRoute } from "@tanstack/react-router";

import { glossario } from "@/lib/glossario";

const descricao = "Significado, em linguagem simples, dos termos usados nos indicadores.";

export const Route = createFileRoute("/glossario")({
  head: () => ({
    meta: [
      { title: "Glossário · Floriano em Foco" },
      { name: "description", content: descricao },
      { property: "og:title", content: "Glossário · Floriano em Foco" },
      { property: "og:description", content: descricao },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Glossario,
});

function Glossario() {
  return (
    <main id="conteudo" tabIndex={-1} className="page">
      <header className="page-header">
        <p className="eyebrow">FLORIANO EM FOCO</p>
        <h1 className="page-title">Glossário</h1>
        <p className="page-description">{descricao}</p>
      </header>
      <dl className="glossary">
        {glossario.map((t) => (
          <div key={t.id} id={t.id}>
            <dt>{t.termo}</dt>
            <dd>{t.definicao}</dd>
          </div>
        ))}
      </dl>
      <p className="page-footer-note">
        As fontes de cada número estão em <Link to="/fontes">Sobre os dados</Link>.
      </p>
    </main>
  );
}
