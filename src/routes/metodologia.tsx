import { Link, createFileRoute } from "@tanstack/react-router";

import { AVISO_COMPARABILIDADE, EXPLICACAO_FAROL, IPS_PUBLICADO } from "@/lib/ips";
import { malha, mapaDeFundo } from "@/lib/mapa";
import { metaDaPagina } from "@/lib/site";
import { Trilha } from "@/components/trilha";

const descricao =
  "Como o mapa foi feito, de onde vêm os limites de bairros, áreas urbana e rural e setores, e os cuidados na leitura.";

export const Route = createFileRoute("/metodologia")({
  head: () => metaDaPagina({ titulo: "Metodologia", descricao, caminho: "/metodologia" }),
  component: Metodologia,
});

function Metodologia() {
  return (
    <main id="conteudo" tabIndex={-1} className="page">
      <Trilha passos={[{ rotulo: "Início", to: "/" }, { rotulo: "Metodologia" }]} />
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
          cada setor no Censo 2022. Os números por área urbana e rural vêm das tabelas oficiais do
          IBGE para essa divisão (SIDRA), e não da soma de setores ou bairros feita por nós.
        </p>
        <p>
          O rendimento do responsável pelo domicílio não aparece por área urbana e rural porque o
          IBGE não publica esse recorte para os municípios.
        </p>
      </section>

      <section className="reading" aria-labelledby="numeros">
        <h2 id="numeros">Números do Censo 2022 no mapa</h2>
        <p>
          Os números por bairro vêm dos arquivos do IBGE &ldquo;Agregados por setores
          censitários&rdquo;, na versão por bairro. Os do município e das áreas urbana e rural vêm
          das tabelas oficiais do SIDRA. São dois produtos diferentes do IBGE e podem ter pequenas
          diferenças entre si: os arquivos por bairro contam os moradores dos domicílios, e as
          tabelas contam a população residente.
        </p>
        <ul>
          <li>
            A soma dos bairros não fecha com a área urbana: três setores urbanos não pertencem a
            bairro nenhum. Em 2022, a soma dos 40 bairros dá 54.610 pessoas, e a área urbana tem
            55.966.
          </li>
          <li>
            Os percentuais (água, esgoto, lixo e alfabetização) e as médias são calculados por nós a
            partir das contagens do IBGE para cada bairro; as fórmulas estão no dicionário de dados
            do projeto.
          </li>
          <li>
            As cores do mapa dividem as áreas em até cinco faixas com quantidades parecidas de áreas
            (quantis). Cores mais escuras indicam valores maiores, e não necessariamente melhores ou
            piores. Para população e domicílios, bairros maiores tendem a ter números maiores só por
            serem maiores; compare de preferência os percentuais e as médias.
          </li>
          <li>
            O IBGE revisa os arquivos de tempos em tempos. A data do arquivo usado aparece na
            observação de cada valor e no dicionário de dados.
          </li>
        </ul>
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

      {IPS_PUBLICADO && (
        <section className="reading" aria-labelledby="ips">
          <h2 id="ips">Índice de Progresso Social (IPS Brasil)</h2>
          <p>
            Os valores de Floriano vêm da exportação em CSV do portal do IPS Brasil, edição por
            edição, sem transformação. A planilha XLSX do mesmo portal não é usada porque parte dos
            números aparece nela convertida em datas. Unidade e sentido de cada indicador (se maior
            ou menor é melhor) foram conferidos no anexo de limites do relatório metodológico de
            cada edição. Quando os valores publicados não cabem na unidade do relatório, o valor
            aparece como indisponível, com o motivo.
          </p>
          <p>{EXPLICACAO_FAROL}</p>
          <p>
            O portal não publica o farol em arquivo: ele foi lido na página de Floriano no portal,
            uma vez por edição, e guardado com a data da consulta e a lista oficial dos 50
            municípios do grupo de comparação.
          </p>
          <p>
            {AVISO_COMPARABILIDADE} Por isso, a página de cada indicador do IPS mostra uma tabela
            por edição, sem gráfico de linha. Veja a <Link to="/ips">página do IPS</Link>.
          </p>
        </section>
      )}
    </main>
  );
}
