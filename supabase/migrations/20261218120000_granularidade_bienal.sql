-- Floriano em Foco — granularidade bienal (Ideb)
--
-- O Ideb é calculado a cada dois anos (2005, 2007, ..., 2025). Com a granularidade 'anual', o
-- site contaria os anos pares como períodos sem dado e interromperia a linha do gráfico.
-- O valor novo só acrescenta uma opção ao tipo: nada do que já existe muda.
-- Período de um indicador bienal: 1º de janeiro do ano de referência, como no anual.

begin;

insert into interno.migracoes (nome) values ('20261218120000_granularidade_bienal');

alter type public.granularidade add value if not exists 'bienal' after 'anual';

commit;
