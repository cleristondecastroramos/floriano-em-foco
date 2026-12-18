import { Link, useRouterState } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { Marca } from "@/components/marca";
import { ICONES_DOS_EIXOS, estiloDoEixo } from "@/lib/temas";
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
  // Tema marcado como atual só na página do tema (/?eixo=); a página inicial não marca nenhum.
  const eixoAtual = local.pathname === "/" ? (local.search as { eixo?: string }).eixo : undefined;

  // Ao trocar de página, o menu fecha.
  useEffect(() => setAberto(false), [local.href]);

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
                <Link to="/fontes">Sobre os dados</Link>
              </li>
              <li>
                <Link to="/glossario">Glossário</Link>
              </li>
            </ul>
          </nav>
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
        to="/"
        search={{ eixo }}
        style={estiloDoEixo(eixo)}
        activeOptions={{ exact: true, includeSearch: true }}
        aria-current={atual === eixo ? "page" : undefined}
      >
        <Icone size={16} aria-hidden="true" />
        {nome}
      </Link>
    </li>
  );
}
