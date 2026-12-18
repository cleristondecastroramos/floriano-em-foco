-- Floriano em Foco — eixo "Conectividade"
--
-- Novo valor do tipo public.eixo para os acessos de internet fixa e de celular da Anatel
-- (Fase E). O valor novo só acrescenta uma opção ao tipo: nada do que já existe muda.

begin;

insert into interno.migracoes (nome) values ('20261224120000_eixo_conectividade');

alter type public.eixo add value if not exists 'conectividade' before 'contexto';

commit;
