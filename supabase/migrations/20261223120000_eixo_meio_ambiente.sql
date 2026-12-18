-- Floriano em Foco — eixo "Meio ambiente"
--
-- Novo valor do tipo public.eixo para os focos de queimada do INPE (Fase E). O valor novo só
-- acrescenta uma opção ao tipo: nada do que já existe muda.

begin;

insert into interno.migracoes (nome) values ('20261223120000_eixo_meio_ambiente');

alter type public.eixo add value if not exists 'meio_ambiente' before 'contexto';

commit;
