-- Floriano em Foco — eixo "Economia e trabalho"
--
-- Novo valor do tipo public.eixo para os indicadores de PIB, empresas, emprego formal e
-- agropecuária do IBGE (Fase E). O valor novo só acrescenta uma opção ao tipo: nada do que já
-- existe muda, e as views passam a mostrar o eixo novo sem alteração.

begin;

insert into interno.migracoes (nome) values ('20261221120000_eixo_economia');

alter type public.eixo add value if not exists 'economia' before 'contexto';

commit;
