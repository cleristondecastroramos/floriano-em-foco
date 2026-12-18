import { Link, createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Download, Info, X } from "lucide-react";

import { CartaoIndicador } from "@/components/cartao-indicador";
import { Dica } from "@/components/dica";
import { EstadoCarregando, EstadoErro, EstadoVazio } from "@/components/estados";
import { GraficoSerie } from "@/components/grafico-serie";
import {
  SeloAtualizacao,
  SeloExemplo,
  SeloFonte,
  SeloLimitacao,
  SeloSemDado,
  SeloSuprimido,
  Selos,
} from "@/components/selos";
import { TabelaSerie } from "@/components/tabela-serie";
import { SeloTema } from "@/components/tema";
import { Trilha } from "@/components/trilha";
import { ICONES_DOS_EIXOS, estiloDoEixo, slugDoEixo } from "@/lib/temas";
import { Button } from "@/components/ui/button";
import { eixos, indicadorQueryOptions, indicadoresQueryOptions } from "@/lib/indicadores";
import { metaDaPagina } from "@/lib/site";
import { MINIMOS_LEGAIS, subtituloDoGrafico, tituloCalculado } from "@/lib/titulos";

/**
 * Guia visual interno: todos os componentes e estados do sistema de design, com dados reais do
 * banco. Fora da navegação, fora do sitemap e com "noindex" (não aparece em buscadores).
 */

const EXEMPLO_GRAFICO = "siope_mde";

export const Route = createFileRoute("/design")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(indicadoresQueryOptions()),
      context.queryClient.ensureQueryData(indicadorQueryOptions(EXEMPLO_GRAFICO)),
    ]),
  head: () => {
    const meta = metaDaPagina({
      titulo: "Guia visual (interno)",
      descricao: "Componentes, cores e estados do sistema de design.",
      caminho: "/design",
    });
    return { ...meta, meta: [...meta.meta, { name: "robots", content: "noindex, nofollow" }] };
  },
  component: GuiaVisual,
});

const CORES_DE_BASE = [
  ["--cor-papel", "Papel: fundo da página"],
  ["--cor-papel-2", "Papel 2: faixas e superfícies"],
  ["--cor-branco", "Branco: campos, tabelas"],
  ["--cor-tinta", "Tinta: texto principal"],
  ["--cor-tinta-2", "Tinta 2: texto secundário"],
  ["--cor-regua", "Régua: linhas decorativas"],
  ["--cor-principal", "Azul-petróleo: links, botões, gráfico"],
  ["--cor-destaque", "Terracota: limitações, sobretítulos"],
  ["--cor-sucesso", "Sucesso (com texto)"],
  ["--cor-alerta", "Alerta (com texto)"],
  ["--cor-erro", "Erro (com texto)"],
] as const;

const ESCALA = [
  ["--texto-4xl", "Título de página (serifada, 49 px)", "serif"],
  ["--texto-3xl", "Número grande (serifada, 39 px)", "serif"],
  ["--texto-2xl", "Título de seção (serifada, 31 px)", "serif"],
  ["--texto-xl", "Título de gráfico (serifada, 25 px)", "serif"],
  ["--texto-lg", "Abertura e destaque (20 px)", "sans"],
  ["--texto-base", "Corpo do texto (16 px)", "sans"],
  ["--texto-sm", "Tabelas e selos (14 px)", "sans"],
  ["--texto-xs", "Notas e metadados (13 px)", "sans"],
] as const;

function GuiaVisual() {
  const { data: indicadores } = useSuspenseQuery(indicadoresQueryOptions());
  const { data: exemplo } = useSuspenseQuery(indicadorQueryOptions(EXEMPLO_GRAFICO));
  const comValor = indicadores.find((i) => i.situacao === "ok" && !i.exemplo);
  const suprimido = indicadores.find((i) => i.situacao === "suprimido");
  const indisponivel = indicadores.find((i) => i.situacao === "indisponivel");
  const minimo = MINIMOS_LEGAIS[EXEMPLO_GRAFICO];
  const ind = exemplo.indicador;
  const ctx = ind && {
    serie: exemplo.serie,
    granularidade: ind.granularidade,
    casasDecimais: ind.casas_decimais,
    unidade: ind.unidade,
  };
  const titulo = ctx && tituloCalculado(ctx, minimo);

  return (
    <main id="conteudo" tabIndex={-1} className="contido guia">
      <header className="page-header">
        <p className="eyebrow">Uso interno · fora da navegação</p>
        <h1 className="page-title">Guia visual</h1>
        <p className="page-description">
          Componentes, cores e estados do sistema de design (proposta A, “Caderno de dados”). Os
          valores ficam em <code>src/design/tokens.css</code>; os números abaixo são reais, lidos do
          banco.
        </p>
      </header>

      <section aria-labelledby="g-cores">
        <h2 id="g-cores">Cores</h2>
        <h3 className="guia-sub">Base</h3>
        <ul className="guia-amostras">
          {CORES_DE_BASE.map(([token, nome]) => (
            <li key={token} className="guia-amostra">
              <div
                className="guia-cor"
                style={{ "--amostra": `var(${token})` } as React.CSSProperties}
              />
              <strong>{nome}</strong>
              <br />
              <code>{token}</code>
            </li>
          ))}
        </ul>
        <h3 className="guia-sub">Temas (sempre com ícone e nome)</h3>
        <ul className="guia-amostras">
          {eixos.map((e) => (
            <li key={e.id} className="guia-amostra">
              <div
                className="guia-cor"
                style={{ "--amostra": `var(--eixo-${e.id})` } as React.CSSProperties}
              />
              <SeloTema eixo={e.id} />
              <br />
              <code>--eixo-{e.id}</code>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="g-tipo">
        <h2 id="g-tipo">Tipografia</h2>
        <p>Source Serif 4 nos títulos e números grandes; Public Sans no texto, tabelas e botões.</p>
        {ESCALA.map(([token, rotulo, familia]) => (
          <p
            key={token}
            style={{
              fontSize: `var(${token})`,
              fontFamily: familia === "serif" ? "var(--fonte-serif)" : "var(--fonte-sans)",
              fontWeight: familia === "serif" ? 600 : 400,
              lineHeight: 1.2,
              margin: "var(--espaco-3) 0",
            }}
          >
            {rotulo} <code style={{ fontSize: "var(--texto-xs)" }}>{token}</code>
          </p>
        ))}
      </section>

      <section aria-labelledby="g-botoes">
        <h2 id="g-botoes">Botões e foco</h2>
        <p>Alvo mínimo de 44 px. Use Tab para ver o foco: contorno de 3 px, nunca escondido.</p>
        <div className="guia-linha">
          <Button>Principal</Button>
          <Button variant="outline">
            <Download aria-hidden="true" /> Baixar CSV
          </Button>
          <Button variant="secondary">Secundário</Button>
          <Button variant="ghost">Discreto</Button>
          <Button variant="link">Link</Button>
          <Button disabled>Indisponível</Button>
        </div>
      </section>

      <section aria-labelledby="g-navegacao">
        <h2 id="g-navegacao">Trilha e cartões de tema</h2>
        <Trilha
          passos={[
            { rotulo: "Início", to: "/" },
            { rotulo: "Educação", eixo: "educacao" },
            { rotulo: "Matrículas na educação básica" },
          ]}
        />
        <ul className="temas-grade">
          {eixos.slice(0, 3).map((e) => {
            const Icone = ICONES_DOS_EIXOS[e.id];
            return (
              <li key={e.id} style={estiloDoEixo(e.id)}>
                <Link to="/temas/$tema" params={{ tema: slugDoEixo(e.id) }} className="tema-cartao">
                  <Icone size={22} aria-hidden="true" />
                  <span className="tema-nome">{e.nome}</span>
                  <span className="tema-contagem">exemplo de cartão de tema</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="g-pagina-indicador">
        <h2 id="g-pagina-indicador">Página do indicador: período, ficha e comparação</h2>
        <p>
          O período fica na URL (<code>?de=2015&amp;ate=2020</code>); com recorte, o título do
          gráfico volta a ser descritivo. Os chips da comparação têm botão de remover de 44 px.
        </p>
        <form className="filtro-periodo" onSubmit={(e) => e.preventDefault()}>
          <fieldset>
            <legend>Período</legend>
            <label>
              De
              <select defaultValue="2015">
                <option>2015</option>
                <option>2020</option>
              </select>
            </label>
            <label>
              até
              <select defaultValue="2020">
                <option>2015</option>
                <option>2020</option>
              </select>
            </label>
          </fieldset>
        </form>
        <dl className="ficha">
          <div>
            <dt>Fórmula</dt>
            <dd>exemplo de fórmula</dd>
          </div>
          <div>
            <dt>Periodicidade na fonte</dt>
            <dd>anual</dd>
          </div>
        </dl>
        <ul className="comparar-escolhidos">
          {eixos.slice(0, 2).map((e) => (
            <li key={e.id} style={estiloDoEixo(e.id)}>
              <span>Indicador de {e.nome.toLowerCase()}</span>
              <button type="button" className="comparar-remover">
                <X size={16} aria-hidden="true" />
                <span className="sr-only">Remover indicador de {e.nome.toLowerCase()}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="g-selos">
        <h2 id="g-selos">Selos e dica</h2>
        <Selos rotulo="Exemplos de selos">
          {ind && <SeloFonte nome={ind.fonte_nome} url={ind.fonte_url} orgao={ind.fonte_orgao} />}
          {ind && <SeloAtualizacao data={ind.atualizado_em} />}
          <SeloLimitacao>valor declarado pela prefeitura ao FNDE</SeloLimitacao>
          <SeloSuprimido />
          <SeloSemDado />
          <SeloExemplo />
        </Selos>
        <p>
          Dica com explicação curta{" "}
          <Dica rotulo="O que é a receita de impostos?">
            Impostos arrecadados pelo município mais as transferências de impostos recebidas da
            União e do estado.
          </Dica>
        </p>
      </section>

      <section aria-labelledby="g-cartoes">
        <h2 id="g-cartoes">Cartão de indicador</h2>
        <div className="indicator-grid">
          {comValor && <CartaoIndicador indicador={comValor} />}
          {suprimido && <CartaoIndicador indicador={suprimido} />}
          {indisponivel && <CartaoIndicador indicador={indisponivel} />}
        </div>
        {!suprimido && (
          <p className="chart-note">Nenhum indicador com valor suprimido no banco hoje.</p>
        )}
      </section>

      {ind && ctx && (
        <section aria-labelledby="g-grafico">
          <h2 id="g-grafico">Gráfico com título calculado</h2>
          <h3 className="grafico-titulo">{titulo?.texto ?? ind.indicador_nome}</h3>
          <p className="grafico-subtitulo">{subtituloDoGrafico(ctx)}</p>
          <GraficoSerie
            serie={exemplo.serie}
            granularidade={ind.granularidade}
            casasDecimais={ind.casas_decimais}
            unidade={ind.unidade}
            titulo={`${ind.indicador_nome} em Floriano, por ano`}
            referencia={minimo && { valor: minimo.valor, rotulo: minimo.rotulo }}
          />
          <p className="chart-note">
            Regra aplicada: <code>{titulo?.regra ?? "nenhuma (título neutro)"}</code>. As regras
            ficam em <code>src/lib/titulos.ts</code>:
          </p>
          <ol className="guia-regras">
            <li>
              Mínimo legal: só com a série completa; diz “mais que”, “pelo menos” ou quantos
              períodos ficaram abaixo.
            </li>
            <li>
              Maior ou menor da série: pelo menos três valores, último período com valor, sem empate
              no valor mostrado.
            </li>
            <li>
              Variação: “subiu”, “caiu” ou “ficou em”, comparando os dois últimos valores como
              aparecem na tela.
            </li>
            <li>Nenhuma regra serve: título neutro, com o nome do indicador.</li>
          </ol>
          <h3 className="guia-sub">Tabela</h3>
          <TabelaSerie
            serie={exemplo.serie}
            granularidade={ind.granularidade}
            casasDecimais={ind.casas_decimais}
            unidade={ind.unidade}
            titulo={`${ind.indicador_nome} em Floriano, por ano`}
          />
        </section>
      )}

      <section aria-labelledby="g-estados">
        <h2 id="g-estados">Estados</h2>
        <h3 className="guia-sub">Aviso</h3>
        <div className="aviso" role="note">
          <Info size={18} aria-hidden="true" />
          <p>Aviso em destaque, com borda terracota e texto. Usado para limitações e exemplos.</p>
        </div>
        <h3 className="guia-sub">Carregando</h3>
        <div className="guia-caixa">
          <EstadoCarregando mensagem="Carregando indicadores…" />
        </div>
        <h3 className="guia-sub">Vazio</h3>
        <div className="guia-caixa">
          <EstadoVazio titulo="Ainda não há dados publicados para este tema">
            Os dados oficiais estão sendo preparados.
          </EstadoVazio>
        </div>
        <h3 className="guia-sub">Erro</h3>
        <div className="guia-caixa">
          <EstadoErro titulo="Não foi possível carregar os dados" />
        </div>
      </section>
    </main>
  );
}
