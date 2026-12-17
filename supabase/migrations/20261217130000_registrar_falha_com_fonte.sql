-- Floriano em Foco — registrar falha de fonte que ainda não foi carregada (Fase 3)
--
-- A versão anterior de ingestao_registrar_falha recebia só o código da fonte. Se a fonte
-- falhasse antes da primeira carga, a linha em public.fontes não existia e o registro da
-- falha era recusado pela chave estrangeira de public.cargas. Agora o pipeline envia os dados
-- da fonte (mesmo formato de p_lote -> 'fonte'); a fonte é criada se ainda não existir, mas
-- seus dados não são alterados por uma falha.

begin;

insert into interno.migracoes (nome) values ('20261217130000_registrar_falha_com_fonte');

drop function public.ingestao_registrar_falha(text, text, text);

create function public.ingestao_registrar_falha(
  p_token text, p_fonte jsonb, p_erro text
) returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fonte text := p_fonte ->> 'codigo';
  v_carga bigint;
begin
  perform interno.validar_token(p_token);

  if v_fonte is null then
    raise exception 'fonte sem codigo' using errcode = '22023';
  end if;

  insert into public.fontes (codigo, nome, orgao, url, licenca, periodicidade, descricao)
  select x.codigo, x.nome, x.orgao, x.url, x.licenca, x.periodicidade, coalesce(x.descricao, '')
  from jsonb_to_record(p_fonte) as x(
    codigo text, nome text, orgao text, url text, licenca text, periodicidade text,
    descricao text)
  on conflict (codigo) do nothing;

  if exists (select 1 from public.fontes where codigo = v_fonte and exemplo) then
    raise exception 'a fonte % é de exemplo e não recebe cargas', v_fonte using errcode = '22023';
  end if;

  insert into public.cargas (fonte_codigo, fim, status, erros)
  values (v_fonte, now(), 'falha', left(p_erro, 4000))
  returning id into v_carga;
  return v_carga;
end;
$$;

revoke all on function public.ingestao_registrar_falha(text, jsonb, text)
  from public, authenticated;
grant execute on function public.ingestao_registrar_falha(text, jsonb, text) to anon;

commit;
