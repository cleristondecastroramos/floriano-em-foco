import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Menu, Search, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { Marca } from "@/components/marca";
import { ICONES_DOS_EIXOS, eixoDoSlug, estiloDoEixo, slugDoEixo } from "@/lib/temas";
import { eixos, type Eixo } from "@/lib/indicadores";
import { IPS_PUBLICADO } from "@/lib/ips";

/**
 * Cabeçalho com a marca, as páginas principais e os nove temas.
 * No celular, tudo fica num menu recolhível (botão "Menu", fecha com Esc e ao trocar de página);
 * a partir de 64rem, as páginas ficam ao lado da marca e os temas numa faixa logo abaixo.
 */
export function Cabecalho() {
  const [aberto, setAberto] = useState(false);
  const idMenu = useId();
  const botao = useRef<HTMLButtonElement>(null);
  const local = useRouterState({ select: (s) => s.location });
  // Tema marcado como atual só na página do tema (/temas/…); as outras páginas não marcam nenhum.
  const eixoAtual = local.pathname.startsWith("/temas/")
    ? eixoDoSlug(local.pathname.slice("/temas/".length))
    : undefined;

  // Ao trocar de página, o menu fecha.
  useEffect(() => setAberto(false), [local.href]);

  // Atalho Ctrl+K (⌘K no Mac): leva à busca. Na página inicial, ao campo de busca dela; nas
  // outras, ao campo do cabeçalho (abrindo o menu no celular). Tem tecla modificadora, então
  // não dispara ao digitar texto (WCAG 2.1.4).
  const naInicio = local.pathname === "/";
  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key.toLowerCase() !== "k" || !(evento.ctrlKey || evento.metaKey)) return;
      if (evento.altKey || evento.shiftKey) return;
      evento.preventDefault();
      if (naInicio) {
        document.getElementById("busca-indicador")?.focus();
        return;
      }
      setAberto(true);
      // O campo fica visível depois que o menu abre.
      requestAnimationFrame(() => document.getElementById("busca-global")?.focus());
    };
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [naInicio]);

  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") {
        setAberto(false);
        botao.current?.focus();
      }
    };
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [aberto]);

  return (
    <header className="cabecalho" id="topo" tabIndex={-1}>
      <div className="cabecalho-topo">
        <Marca />
        <button
          ref={botao}
          type="button"
          className="botao-menu"
          aria-expanded={aberto}
          aria-controls={idMenu}
          onClick={() => setAberto((v) => !v)}
        >
          {aberto ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          Menu
        </button>
        <div id={idMenu} className="navegacao" data-aberta={aberto}>
          <nav aria-label="Principal">
            <h2>Páginas</h2>
            <ul className="nav-lista">
              <li>
                <Link to="/mapa" activeOptions={{ includeSearch: false }}>
                  Mapa
                </Link>
              </li>
              {IPS_PUBLICADO && (
                <li>
                  <Link to="/ips" activeOptions={{ includeSearch: false }}>
                    IPS
                  </Link>
                </li>
              )}
              <li>
                <Link to="/comparar" activeOptions={{ includeSearch: false }}>
                  Comparar
                </Link>
              </li>
              <li>
                <Link to="/fontes">Sobre os dados</Link>
              </li>
              <li>
                <Link to="/glossario">Glossário</Link>
              </li>
            </ul>
          </nav>
          {/* Na página inicial, a busca principal fica no conteúdo; aqui não se repete. */}
          {!naInicio && <BuscaGlobal />}
          <nav aria-label="Temas" className="temas-faixa">
            <h2>Temas</h2>
            <ul className="temas-lista">
              {eixos.map((item) => (
                <LinkDoTema key={item.id} eixo={item.id} nome={item.nome} atual={eixoAtual} />
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </header>
  );
}

function LinkDoTema({
  eixo,
  nome,
  atual,
}: {
  eixo: Eixo;
  nome: string;
  atual?: string | undefined;
}) {
  const Icone = ICONES_DOS_EIXOS[eixo];
  return (
    <li>
      <Link
        to="/temas/$tema"
        params={{ tema: slugDoEixo(eixo) }}
        style={estiloDoEixo(eixo)}
        aria-current={atual === eixo ? "page" : undefined}
      >
        <Icone size={16} aria-hidden="true" />
        {nome}
      </Link>
    </li>
  );
}

/**
 * Busca do cabeçalho: envia para a página inicial (/?busca=), que mostra os resultados com ou
 * sem JavaScript.
 */
function BuscaGlobal() {
  const navigate = useNavigate();
  return (
    <form
      role="search"
      aria-label="Buscar indicador"
      action="/"
      method="get"
      className="busca-global"
      onSubmit={(evento) => {
        evento.preventDefault();
        const termo = String(new FormData(evento.currentTarget).get("busca") ?? "").trim();
        void navigate({ to: "/", search: termo ? { busca: termo } : {} });
      }}
    >
      <label htmlFor="busca-global" className="sr-only">
        Buscar indicador
      </label>
      <input
        id="busca-global"
        name="busca"
        type="search"
        placeholder="Buscar indicador"
        autoComplete="off"
        aria-keyshortcuts="Control+K Meta+K"
        aria-describedby="busca-global-dica"
      />
      <span id="busca-global-dica" className="sr-only">
        Atalho: Ctrl+K.
      </span>
      <button type="submit">
        <Search size={18} aria-hidden="true" />
        <span className="sr-only">Buscar</span>
      </button>
      <kbd className="busca-global-atalho" aria-hidden="true">
        Ctrl K
      </kbd>
    </form>
  );
}
