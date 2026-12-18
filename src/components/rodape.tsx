import { Link } from "@tanstack/react-router";

import { Marca } from "@/components/marca";
import { CONTATO, URL_DICIONARIO } from "@/lib/site";

/** Rodapé: crédito da UFPI, links dos dados e do projeto, e contato (mesma posição em toda página). */
export function Rodape() {
  return (
    <footer className="rodape">
      <div className="rodape-grade">
        <div>
          <Marca />
          <p>
            Projeto de extensão da Universidade Federal do Piauí (UFPI), Curso Superior de
            Tecnologia em Gestão de Dados, Polo de Floriano.
          </p>
          <p>Números de fontes oficiais e públicas, abertos e agregados, sem dados pessoais.</p>
        </div>
        <nav aria-labelledby="rodape-dados">
          <h2 id="rodape-dados">Os dados</h2>
          <ul>
            <li>
              <Link to="/fontes">Sobre os dados</Link>
            </li>
            <li>
              <Link to="/fontes" hash="lista-fontes">
                Fontes e licenças
              </Link>
            </li>
            <li>
              <a href={URL_DICIONARIO} target="_blank" rel="noreferrer">
                Dicionário de dados
                <span className="sr-only"> (abre em nova aba)</span>
              </a>
            </li>
            <li>
              <Link to="/situacao">Situação dos dados</Link>
            </li>
            <li>
              <Link to="/metodologia">Metodologia</Link>
            </li>
            <li>
              <Link to="/glossario">Glossário</Link>
            </li>
          </ul>
        </nav>
        <div>
          <h2 id="rodape-projeto">O projeto</h2>
          <ul aria-labelledby="rodape-projeto">
            <li>
              <Link to="/privacidade">Privacidade</Link>
            </li>
          </ul>
          <p className="rodape-contato">
            Contato: <span>{CONTATO}</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
