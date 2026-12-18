-- Floriano em Foco — farol de desempenho (Fase D: IPS Brasil)
--
-- O IPS Brasil classifica cada nota de um município como relativamente forte, neutra ou fraca
-- em comparação com um grupo de 50 municípios da mesma faixa de PIB per capita ("farol"), ou
-- sem informação para a comparação. Esta migração guarda essa classificação junto do valor:
--   - tipo public.farol ('forte', 'neutro', 'fraco', 'sem_informacao')
--   - valores.farol, opcional (nulo para as fontes que não têm farol)
--   - ingestao_carregar aceita valores[].farol; lotes antigos continuam válidos
--   - v_valores e v_indicadores_recentes ganham a coluna farol, no fim
-- Nenhum dado do IPS é carregado por esta migração.

begin;

insert into interno.migracoes (nome) values ('20261220120000_farol_de_desempenho');

create type public.farol as enum ('forte', 'neutro', 'fraco', 'sem_informacao');

alter table public.valores add column farol public.farol;

-- Formato de p_lote: igual ao de 20261219120000_territorios_intramunicipais, com o campo
-- opcional valores[].farol.
create or replace function public.ingestao_carregar(p_token text, p_lote jsonb) returns jsonb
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

  -- Territórios (pai_codigo pode apontar para outro território do mesmo lote)
  insert into public.territorios as t (codigo, nome, nivel, uf, pai_codigo, ano_malha)
  select x.codigo, x.nome, x.nivel, x.uf, x.pai_codigo, x.ano_malha
  from jsonb_to_recordset(coalesce(p_lote -> 'territorios', '[]'::jsonb)) as x(
    codigo text, nome text, nivel public.nivel_territorial, uf text, pai_codigo text,
    ano_malha smallint)
  on conflict (codigo) do update set
    nome = excluded.nome,
    nivel = excluded.nivel,
    uf = excluded.uf,
    pai_codigo = excluded.pai_codigo,
    ano_malha = excluded.ano_malha
  where (t.nome, t.nivel, t.uf, t.pai_codigo, t.ano_malha)
    is distinct from
    (excluded.nome, excluded.nivel, excluded.uf, excluded.pai_codigo, excluded.ano_malha);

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
    formula, como_ler, limitacoes, casas_decimais, ordem, pai_codigo)
  select
    x.codigo, x.eixo, x.nome, x.descricao, x.unidade, v_fonte,
    coalesce(x.granularidade, 'anual'), x.nivel_territorial,
    coalesce(x.formula, ''), coalesce(x.como_ler, ''), coalesce(x.limitacoes, ''),
    coalesce(x.casas_decimais, 0), coalesce(x.ordem, 0), x.pai_codigo
  from jsonb_to_recordset(coalesce(p_lote -> 'indicadores', '[]'::jsonb)) as x(
    codigo text, eixo public.eixo, nome text, descricao text, unidade text,
    granularidade public.granularidade, nivel_territorial public.nivel_territorial,
    formula text, como_ler text, limitacoes text, casas_decimais smallint, ordem smallint,
    pai_codigo text)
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
    ordem = excluded.ordem,
    pai_codigo = excluded.pai_codigo
  where (i.eixo, i.nome, i.descricao, i.unidade, i.granularidade, i.nivel_territorial,
         i.formula, i.como_ler, i.limitacoes, i.casas_decimais, i.ordem, i.pai_codigo)
    is distinct from
    (excluded.eixo, excluded.nome, excluded.descricao, excluded.unidade, excluded.granularidade,
     excluded.nivel_territorial, excluded.formula, excluded.como_ler, excluded.limitacoes,
     excluded.casas_decimais, excluded.ordem, excluded.pai_codigo);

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
    indicador_codigo, territorio_codigo, periodo, valor, situacao, observacao, farol, carga_id)
  select
    x.indicador_codigo, x.territorio_codigo, x.periodo, x.valor,
    coalesce(x.situacao, 'ok'), x.observacao, x.farol, v_carga
  from jsonb_to_recordset(coalesce(p_lote -> 'valores', '[]'::jsonb)) as x(
    indicador_codigo text, territorio_codigo text, periodo date, valor numeric,
    situacao public.situacao_valor, observacao text, farol public.farol)
  on conflict (indicador_codigo, territorio_codigo, periodo) do update set
    valor = excluded.valor,
    situacao = excluded.situacao,
    observacao = excluded.observacao,
    farol = excluded.farol,
    carga_id = excluded.carga_id,
    atualizado_em = now()
  where (v.valor, v.situacao, v.observacao, v.farol)
    is distinct from (excluded.valor, excluded.situacao, excluded.observacao, excluded.farol);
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

create or replace view public.v_valores with (security_invoker = true) as
select
  v.indicador_codigo,
  i.eixo,
  i.nome as indicador_nome,
  i.unidade,
  i.casas_decimais,
  i.granularidade,
  v.territorio_codigo,
  t.nome as territorio_nome,
  t.nivel as territorio_nivel,
  v.periodo,
  v.valor,
  v.situacao,
  v.observacao,
  v.atualizado_em,
  f.codigo as fonte_codigo,
  f.nome as fonte_nome,
  f.orgao as fonte_orgao,
  f.url as fonte_url,
  f.exemplo,
  v.farol
from public.valores v
join public.indicadores i on i.codigo = v.indicador_codigo
join public.territorios t on t.codigo = v.territorio_codigo
join public.fontes f on f.codigo = i.fonte_codigo
where i.ativo;

create or replace view public.v_indicadores_recentes with (security_invoker = true) as
select distinct on (v.indicador_codigo, v.territorio_codigo)
  v.indicador_codigo,
  i.eixo,
  i.nome as indicador_nome,
  i.descricao,
  i.unidade,
  i.casas_decimais,
  i.granularidade,
  i.nivel_territorial,
  i.como_ler,
  i.limitacoes,
  i.ordem,
  v.territorio_codigo,
  t.nome as territorio_nome,
  t.nivel as territorio_nivel,
  v.periodo,
  v.valor,
  v.situacao,
  v.atualizado_em,
  f.codigo as fonte_codigo,
  f.nome as fonte_nome,
  f.orgao as fonte_orgao,
  f.url as fonte_url,
  f.exemplo,
  v.farol
from public.valores v
join public.indicadores i on i.codigo = v.indicador_codigo
join public.territorios t on t.codigo = v.territorio_codigo
join public.fontes f on f.codigo = i.fonte_codigo
where i.ativo
order by v.indicador_codigo, v.territorio_codigo, v.periodo desc;

commit;
