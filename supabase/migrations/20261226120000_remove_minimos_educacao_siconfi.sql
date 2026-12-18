-- Floriano em Foco — retira os mínimos da educação vindos do Siconfi
--
-- Os percentuais mínimos da educação (25% em MDE e 70% do Fundeb na remuneração) passam a vir
-- do SIOPE (fonte fnde_siope, série de 2008 em diante). Os mesmos indicadores tirados do RREO no
-- Siconfi (só de 2023 em diante, com valores um pouco diferentes) deixam de ser gerados; aqui
-- saem do banco, com seus valores (on delete cascade), para não haver dois números para a mesma
-- coisa. O mínimo da saúde (tesouro_minimo_saude) continua.

begin;

insert into interno.migracoes (nome) values ('20261226120000_remove_minimos_educacao_siconfi');

delete from public.indicadores
where fonte_codigo = 'tesouro_siconfi'
  and codigo in ('tesouro_minimo_educacao', 'tesouro_fundeb_remuneracao');

commit;
