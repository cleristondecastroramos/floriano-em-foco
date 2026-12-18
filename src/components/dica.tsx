import { Info } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

/**
 * Dica que abre com clique, toque ou Enter e fecha com Esc, novo clique ou clique fora.
 * Não depende de passar o mouse (funciona no celular e no teclado) e o texto é anunciado
 * pelo leitor de tela ao abrir (região viva).
 */
export function Dica({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  const [aberta, setAberta] = useState(false);
  const id = useId();
  const raiz = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!aberta) return;
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") setAberta(false);
    };
    const aoClicar = (evento: MouseEvent) => {
      if (!raiz.current?.contains(evento.target as Node)) setAberta(false);
    };
    document.addEventListener("keydown", aoTeclar);
    document.addEventListener("click", aoClicar);
    return () => {
      document.removeEventListener("keydown", aoTeclar);
      document.removeEventListener("click", aoClicar);
    };
  }, [aberta]);

  return (
    <span className="dica" ref={raiz}>
      <button
        type="button"
        className="dica-botao"
        aria-expanded={aberta}
        aria-controls={id}
        onClick={() => setAberta((v) => !v)}
      >
        <Info size={18} aria-hidden="true" />
        <span className="sr-only">{rotulo}</span>
      </button>
      <span id={id} role="status">
        {aberta && <span className="dica-balao">{children}</span>}
      </span>
    </span>
  );
}
