import { EXPLICACAO_FAROL, textoDoFarol, type Farol } from "@/lib/ips";

/** Selo do farol: a cor sempre acompanhada do texto (a cor sozinha não basta, WCAG 1.4.1). */
export function SeloFarol({ farol }: { farol: Farol | null | undefined }) {
  if (!farol) return null;
  return (
    <span className={`farol farol-${farol}`}>
      <span className="farol-ponto" aria-hidden="true" />
      {textoDoFarol[farol]}
    </span>
  );
}

/** Explicação e legenda do farol, exibidas sempre que o farol aparece. */
export function LegendaFarol({ grupo }: { grupo?: readonly string[] }) {
  return (
    <section aria-labelledby="como-ler-farol" className="farol-legenda">
      <h2 id="como-ler-farol">Como ler o farol</h2>
      <p>{EXPLICACAO_FAROL}</p>
      <ul>
        {(Object.keys(textoDoFarol) as Farol[]).map((f) => (
          <li key={f}>
            <SeloFarol farol={f} />
          </li>
        ))}
      </ul>
      {grupo && grupo.length > 0 && (
        <details className="table-details">
          <summary>Ver os {grupo.length} municípios do grupo de comparação</summary>
          <p className="farol-grupo">{grupo.join(", ")}.</p>
        </details>
      )}
    </section>
  );
}
