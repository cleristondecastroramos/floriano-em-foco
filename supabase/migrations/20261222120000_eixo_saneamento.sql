-- Floriano em Foco — eixo "Saneamento"
--
-- Novo valor do tipo public.eixo para os indicadores de água, esgoto e resíduos sólidos do
-- SINISA (Fase E). O valor novo só acrescenta uma opção ao tipo: nada do que já existe muda.

begin;

insert into interno.migracoes (nome) values ('20261222120000_eixo_saneamento');

alter type public.eixo add value if not exists 'saneamento' before 'contexto';

commit;
