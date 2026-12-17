import { Link, createFileRoute } from "@tanstack/react-router";

import { malha, mapaDeFundo } from "@/lib/mapa";
import { metaDaPagina } from "@/lib/site";

const descricao =
  "Como o mapa foi feito, de onde vêm os limites de bairros, áreas urbana e rural e setores, e os cuidados na leitura.";

export const Route = createFileRoute("/metodologia")({
  head: () => metaDaPagina({ titulo: "Metodologia", descricao, caminho: "/metodologia" }),
  component: Metodologia,
});

function Metodologia() {
  return (
    <main id="conteudo" tabIndex={-1} className="page">
      <header className="page-header">
        <p className="eyebrow">FLORIANO EM FOCO</p>
        <h1 className="page-title">Metodologia</h1>
        <p className="page-description">{descricao}</p>
      </header>

      <section className="reading" aria-labelledby="mapa">
        <h2 id="mapa">O mapa</h2>
        <p>
          Os limites do <Link to="/mapa">mapa</Link> vêm da malha de setores censitários do{" "}
          <a href={malha.url}>{malha.fonte}</a>, publicada pelo IBGE em 12/11/2024. Do arquivo do
          Piauí, guardamos só Floriano. Os bairros, a área urbana, a área rural e o contorno do
          município são formados pela junção desses setores, e os bairros resultantes são
          conferidos, um a um, com o arquivo de bairros do próprio IBGE.
        </p>
        <ul>
          <li>
            Os desenhos foram simplificados para carregar rápido no celular (ficaram cerca de 15%
            dos pontos, sem abrir buracos nem sobrepor áreas vizinhas). Servem para localizar, não
            para medir áreas ou distâncias.
          </li>
          <li>
            O IBGE entrega os limites no sistema de referência SIRGAS 2000; eles foram convertidos
            para WGS 84, o usado pelos mapas na internet. A diferença entre os dois é menor que um
            metro.
          </li>
          <li>
            Os arquivos do mapa ficam no próprio site (pasta <code>public/geo</code> do código), sem
            banco de dados geográfico. Uma rotina do projeto os gera de novo quando o IBGE publicar
            outra malha.
          </li>
        </ul>
      </section>

      <section className="reading" aria-labelledby="bairros">
        <h2 id="bairros">Bairros</h2>
        <p>
          Usamos a divisão em 40 bairros que o IBGE adotou no Censo 2022. Ela pode não ser igual à
          divisão oficial da Prefeitura de Floriano, nem ao que os moradores chamam de bairro no dia
          a dia. Se a Prefeitura publicar uma lei ou mapa de bairros, ele poderá entrar no site numa
          etapa à parte, sem misturar com a divisão do IBGE.
        </p>
        <ul>
          <li>A área rural não tem bairros.</li>
          <li>
            Três setores censitários da área urbana não pertencem a nenhum bairro na divisão do
            IBGE. Eles aparecem na camada de setores, mas não entram em nenhum bairro.
          </li>
        </ul>
      </section>

      <section className="reading" aria-labelledby="situacao">
        <h2 id="situacao">Área urbana e área rural</h2>
        <p>
          A área urbana e a área rural seguem a situação (urbana ou rural) que o IBGE atribuiu a
          cada setor no Censo 2022. Quando houver números por área urbana e rural, eles virão das
          tabelas oficiais do IBGE para essa divisão, e não da soma de setores feita por nós.
        </p>
      </section>

      <section className="reading" aria-labelledby="setores">
        <h2 id="setores">Setores censitários e aglomerados rurais</h2>
        <p>
          Os 123 setores censitários são as áreas de coleta do Censo. No site, eles aparecem só como
          desenho, sem números: os dados são mostrados por bairro e por área urbana e rural, que
          reúnem mais pessoas e evitam números muito pequenos.
        </p>
        <p>
          Três aglomerados rurais com nome aparecem no mapa apenas como referência geográfica, sem
          indicadores próprios: Agrovila do PA Fazenda Coelho, Comunidade Quilombola Manga e Amolar.
        </p>
      </section>

      <section className="reading" aria-labelledby="fundo">
        <h2 id="fundo">Mapa de fundo</h2>
        <p>
          As ruas, rios e nomes de lugares no fundo do mapa são do{" "}
          <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, mantido por
          voluntários e de uso livre com atribuição. Usamos o serviço de imagens do mapa da Fundação
          OpenStreetMap seguindo a <a href={mapaDeFundo.politicaDeUso}>política de uso dele</a>: o
          mapa só pede as imagens da área que você está vendo, não guarda imagens para uso sem
          internet e mostra a atribuição sobre o mapa. O serviço é gratuito e sem garantia; se ele
          mudar as regras ou ficar fora do ar, os limites e a tabela continuam funcionando e o
          provedor do fundo pode ser trocado com uma mudança pequena no código.
        </p>
        <p>
          O que acontece com os dados do seu acesso ao carregar essas imagens está em{" "}
          <Link to="/privacidade">Privacidade</Link>.
        </p>
      </section>
    </main>
  );
}
