import { Link, createFileRoute } from "@tanstack/react-router";

import { mapaDeFundo } from "@/lib/mapa";
import { metaDaPagina } from "@/lib/site";
import { Trilha } from "@/components/trilha";

const descricao =
  "O que o site guarda sobre quem o visita (nada pessoal) e quais serviços externos recebem dados do seu acesso.";

export const Route = createFileRoute("/privacidade")({
  head: () => metaDaPagina({ titulo: "Privacidade", descricao, caminho: "/privacidade" }),
  component: Privacidade,
});

function Privacidade() {
  return (
    <main id="conteudo" tabIndex={-1} className="page">
      <Trilha passos={[{ rotulo: "Início", to: "/" }, { rotulo: "Privacidade" }]} />
      <header className="page-header">
        <p className="eyebrow">FLORIANO EM FOCO</p>
        <h1 className="page-title">Privacidade</h1>
        <p className="page-description">{descricao}</p>
      </header>

      <section className="reading" aria-labelledby="resumo">
        <h2 id="resumo">Em resumo</h2>
        <ul>
          <li>Não há cadastro, login, formulário nem cookies neste site.</li>
          <li>
            Os números publicados são dados abertos e agregados de órgãos públicos, sem informação
            sobre pessoas.
          </li>
          <li>
            Ao abrir o site, seu navegador se comunica com alguns serviços externos, listados
            abaixo. Como em qualquer acesso à internet, eles recebem o endereço IP e dados técnicos
            do navegador.
          </li>
        </ul>
      </section>

      <section className="reading" aria-labelledby="servicos">
        <h2 id="servicos">Serviços que recebem dados do seu acesso</h2>
        <ul>
          <li>
            <strong>Vercel</strong>, que hospeda o site. Ver a{" "}
            <a href="https://vercel.com/legal/privacy-policy">política de privacidade da Vercel</a>.
          </li>
          <li>
            <strong>GoatCounter</strong>, que conta as visitas de cada página. Ele não usa cookies,
            não guarda o endereço IP e registra só totais (página, navegador, sistema, país, tamanho
            da tela). Ver a{" "}
            <a href="https://www.goatcounter.com/help/privacy">
              política de privacidade do GoatCounter
            </a>
            .
          </li>
          <li>
            <strong>Fundação OpenStreetMap</strong>, só na página do <Link to="/mapa">mapa</Link>:
            as imagens do mapa de fundo vêm dos servidores dela, que recebem o endereço IP, o
            navegador e o endereço deste site. Ver a{" "}
            <a href={mapaDeFundo.privacidade}>política de privacidade da Fundação OpenStreetMap</a>{" "}
            (em inglês).
          </li>
        </ul>
        <p>
          Os dados dos painéis vêm do banco do projeto, consultado pelo nosso próprio servidor: o
          seu navegador não fala diretamente com o banco.
        </p>
      </section>
    </main>
  );
}
