-- Remove TODOS os dados de exemplo (fontes com exemplo = true e o que depende delas).
-- Obrigatório antes de considerar o ambiente público pronto (ver critérios de pronto).

begin;

delete from public.valores v
using public.indicadores i, public.fontes f
where v.indicador_codigo = i.codigo and i.fonte_codigo = f.codigo and f.exemplo;

delete from public.indicadores i
using public.fontes f
where i.fonte_codigo = f.codigo and f.exemplo;

delete from public.cargas c
using public.fontes f
where c.fonte_codigo = f.codigo and f.exemplo;

delete from public.fontes where exemplo;

commit;
