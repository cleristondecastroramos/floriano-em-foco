-- Floriano em Foco — funções de ingestão protegidas por token (Fase 2)
--
-- O Lovable Cloud não expõe a chave de serviço nem conexão direta com o banco. Por isso o
-- pipeline (GitHub Actions) escreve chamando estas funções pela API pública (chave
-- publishable) e apresentando um token. Só o hash SHA-256 do token fica no banco; o token
-- em si fica apenas nos segredos do GitHub. Ver docs/migracoes.md para criar e revogar.

begin;

insert into interno.migracoes (nome) values ('20261217120100_funcoes_de_ingestao');

create table interno.tokens_ingestao (
  id bigint generated always as identity primary key,
  descricao text not null,
  hash_sha256 text not null unique check (hash_sha256 ~ '^[0-9a-f]{64}$'),
  criado_em timestamptz not null default now(),
  revogado_em timestamptz
);
alter table interno.tokens_ingestao enable row level security;

-- Valida o token; erro genérico, sem dizer se o token existe ou foi revogado.
create function interno.validar_token(p_token text) returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_token is null
    or length(p_token) < 32
    or not exists (
      select 1
      from interno.tokens_ingestao t
      where t.hash_sha256 = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
        and t.revogado_em is null
    )
  then
    raise exception 'token de ingestão inválido' using errcode = '28000';
  end if;
end;
$$;

-- Carrega um lote de uma fonte de forma idempotente, numa única transação.
--
-- Formato de p_lote (jsonb):
-- {
--   "fonte":        { codigo, nome, orgao, url, licenca, periodicidade, descricao },
--   "territorios":  [ { codigo, nome, nivel, uf } ],                          (opcional)
--   "indicadores":  [ { codigo, eixo, nome, descricao, unidade, granularidade,
--                       nivel_territorial, formula, como_ler, limitacoes,
--                       casas_decimais, ordem } ],                            (opcional)
--   "valores":      [ { indicador_codigo, territorio_codigo, periodo ('AAAA-MM-01'),
--                       valor, situacao ('ok' | 'suprimido' | 'indisponivel'),
--                       observacao } ]
-- }
-- Todos os indicadores e valores do lote precisam pertencer à fonte do lote.
-- Reenviar o mesmo lote não altera nada (valores iguais mantêm atualizado_em).
create function public.ingestao_carregar(p_token text, p_lote jsonb) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fonte text := p_lote -> 'fonte' ->> 'codigo';
  v_carga bigint;
  v_recebidos integer := coalesce(jsonb_array_length(p_lote -> 'valores'), 0);
  v_alterados integer := 0;
begin
  perform interno.validar_token(p_token);

  if v_fonte is null then
    raise exception 'lote sem fonte.codigo' using errcode = '22023';
  end if;
  if v_recebidos > 50000 then
    raise exception 'lote com % valores; o limite é 50000 por chamada', v_recebidos
      using errcode = '54000';
  end if;

  -- Fonte
  insert into public.fontes as f (codigo, nome, orgao, url, licenca, periodicidade, descricao)
  select x.codigo, x.nome, x.orgao, x.url, x.licenca, x.periodicidade, coalesce(x.descricao, '')
  from jsonb_to_record(p_lote -> 'fonte') as x(
    codigo text, nome text, orgao text, url text, licenca text, periodicidade text,
    descricao text)
  on conflict (codigo) do update set
    nome = excluded.nome,
    orgao = excluded.orgao,
    url = excluded.url,
    licenca = excluded.licenca,
    periodicidade = excluded.periodicidade,
    descricao = excluded.descricao
  where (f.nome, f.orgao, f.url, f.licenca, f.periodicidade, f.descricao)
    is distinct from
    (excluded.nome, excluded.orgao, excluded.url, excluded.licenca, excluded.periodicidade,
     excluded.descricao);

  if exists (select 1 from public.fontes where codigo = v_fonte and exemplo) then
    raise exception 'a fonte % é de exemplo e não recebe cargas', v_fonte using errcode = '22023';
  end if;

  insert into public.cargas (fonte_codigo) values (v_fonte) returning id into v_carga;

  -- Territórios
  insert into public.territorios as t (codigo, nome, nivel, uf)
  select x.codigo, x.nome, x.nivel, x.uf
  from jsonb_to_recordset(coalesce(p_lote -> 'territorios', '[]'::jsonb)) as x(
    codigo text, nome text, nivel public.nivel_territorial, uf text)
  on conflict (codigo) do update set nome = excluded.nome, nivel = excluded.nivel, uf = excluded.uf
  where (t.nome, t.nivel, t.uf) is distinct from (excluded.nome, excluded.nivel, excluded.uf);

  -- Indicadores (sempre vinculados à fonte do lote)
  if exists (
    select 1
    from jsonb_to_recordset(coalesce(p_lote -> 'indicadores', '[]'::jsonb)) as x(codigo text)
    join public.indicadores i on i.codigo = x.codigo
    where i.fonte_codigo <> v_fonte
  ) then
    raise exception 'o lote tenta alterar indicador de outra fonte' using errcode = '42501';
  end if;

  insert into public.indicadores as i (
    codigo, eixo, nome, descricao, unidade, fonte_codigo, granularidade, nivel_territorial,
    formula, como_ler, limitacoes, casas_decimais, ordem)
  select
    x.codigo, x.eixo, x.nome, x.descricao, x.unidade, v_fonte,
    coalesce(x.granularidade, 'anual'), x.nivel_territorial,
    coalesce(x.formula, ''), coalesce(x.como_ler, ''), coalesce(x.limitacoes, ''),
    coalesce(x.casas_decimais, 0), coalesce(x.ordem, 0)
  from jsonb_to_recordset(coalesce(p_lote -> 'indicadores', '[]'::jsonb)) as x(
    codigo text, eixo public.eixo, nome text, descricao text, unidade text,
    granularidade public.granularidade, nivel_territorial public.nivel_territorial,
    formula text, como_ler text, limitacoes text, casas_decimais smallint, ordem smallint)
  on conflict (codigo) do update set
    eixo = excluded.eixo,
    nome = excluded.nome,
    descricao = excluded.descricao,
    unidade = excluded.unidade,
    granularidade = excluded.granularidade,
    nivel_territorial = excluded.nivel_territorial,
    formula = excluded.formula,
    como_ler = excluded.como_ler,
    limitacoes = excluded.limitacoes,
    casas_decimais = excluded.casas_decimais,
    ordem = excluded.ordem
  where (i.eixo, i.nome, i.descricao, i.unidade, i.granularidade, i.nivel_territorial,
         i.formula, i.como_ler, i.limitacoes, i.casas_decimais, i.ordem)
    is distinct from
    (excluded.eixo, excluded.nome, excluded.descricao, excluded.unidade, excluded.granularidade,
     excluded.nivel_territorial, excluded.formula, excluded.como_ler, excluded.limitacoes,
     excluded.casas_decimais, excluded.ordem);

  -- Valores
  if exists (
    select 1
    from jsonb_to_recordset(coalesce(p_lote -> 'valores', '[]'::jsonb)) as x(indicador_codigo text)
    left join public.indicadores i on i.codigo = x.indicador_codigo
    where i.codigo is null or i.fonte_codigo <> v_fonte
  ) then
    raise exception 'o lote tem valores de indicador inexistente ou de outra fonte'
      using errcode = '23503';
  end if;

  insert into public.valores as v (
    indicador_codigo, territorio_codigo, periodo, valor, situacao, observacao, carga_id)
  select
    x.indicador_codigo, x.territorio_codigo, x.periodo, x.valor,
    coalesce(x.situacao, 'ok'), x.observacao, v_carga
  from jsonb_to_recordset(coalesce(p_lote -> 'valores', '[]'::jsonb)) as x(
    indicador_codigo text, territorio_codigo text, periodo date, valor numeric,
    situacao public.situacao_valor, observacao text)
  on conflict (indicador_codigo, territorio_codigo, periodo) do update set
    valor = excluded.valor,
    situacao = excluded.situacao,
    observacao = excluded.observacao,
    carga_id = excluded.carga_id,
    atualizado_em = now()
  where (v.valor, v.situacao, v.observacao)
    is distinct from (excluded.valor, excluded.situacao, excluded.observacao);
  get diagnostics v_alterados = row_count;

  update public.cargas
  set status = 'sucesso', fim = now(), linhas = v_recebidos
  where id = v_carga;

  return jsonb_build_object(
    'carga_id', v_carga,
    'valores_recebidos', v_recebidos,
    'valores_alterados', v_alterados
  );
end;
$$;

-- Registra uma tentativa que falhou antes ou durante a carga (a carga em si é desfeita).
create function public.ingestao_registrar_falha(
  p_token text, p_fonte_codigo text, p_erro text
) returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_carga bigint;
begin
  perform interno.validar_token(p_token);
  insert into public.cargas (fonte_codigo, fim, status, erros)
  values (p_fonte_codigo, now(), 'falha', left(p_erro, 4000))
  returning id into v_carga;
  return v_carga;
end;
$$;

revoke all on function interno.validar_token(text) from public;
revoke all on function public.ingestao_carregar(text, jsonb) from public, authenticated;
revoke all on function public.ingestao_registrar_falha(text, text, text)
  from public, authenticated;
-- O pipeline chama pela API pública (papel anon); o token é a única autorização.
grant execute on function public.ingestao_carregar(text, jsonb) to anon;
grant execute on function public.ingestao_registrar_falha(text, text, text) to anon;

commit;
