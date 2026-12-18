-- Floriano em Foco — eixo "Participação"
--
-- Novo valor do tipo public.eixo para os eleitores aptos e a abstenção nas eleições, a partir
-- dos dados abertos do TSE (Fase E). O valor novo só acrescenta uma opção ao tipo: nada do que
-- já existe muda.

begin;

insert into interno.migracoes (nome) values ('20261225120000_eixo_participacao');

alter type public.eixo add value if not exists 'participacao' before 'contexto';

commit;
