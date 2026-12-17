-- Floriano em Foco — modelo de dados (Fase 2)
--
-- Aplicar no editor SQL do Lovable Cloud (Cloud → Manage → SQL editor), colando o arquivo
-- inteiro. Tudo roda numa transação: se qualquer comando falhar, nada é alterado.
-- Reaplicar esta migração falha na primeira linha (registro duplicado em interno.migracoes).

begin;

-- Controle de migrações -----------------------------------------------------------------

create schema if not exists interno;
revoke all on schema interno from public;

create table if not exists interno.migracoes (
  nome text primary key,
  aplicada_em timestamptz not null default now()
);

insert into interno.migracoes (nome) values ('20261217120000_modelo_de_dados');

-- Protótipo do Lovable ------------------------------------------------------------------
-- A tabela antiga tinha só 6 linhas fictícias; elas foram reproduzidas, marcadas como
-- exemplo, em supabase/seed/exemplo.sql.

drop table if exists public.indicadores;

-- Tipos ---------------------------------------------------------------------------------

create type public.eixo as enum ('saude', 'educacao', 'assistencia_social', 'contexto');
create type public.nivel_territorial as enum ('municipio', 'regiao', 'estado', 'pais');
create type public.granularidade as enum ('anual', 'mensal');
-- ok: valor publicado | suprimido: omitido pela fonte por sigilo | indisponivel: não publicado
create type public.situacao_valor as enum ('ok', 'suprimido', 'indisponivel');
create type public.status_carga as enum ('em_andamento', 'sucesso', 'falha');

-- Atualização automática de atualizado_em ------------------------------------------------

create function interno.tocar_atualizado_em() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

-- Tabelas -------------------------------------------------------------------------------

create table public.fontes (
  codigo text primary key check (codigo ~ '^[a-z0-9_]+$'),
  nome text not null,
  orgao text not null,
  url text not null check (url ~ '^https?://'),
  licenca text not null,
  periodicidade text not null,
  descricao text not null default '',
  -- true somente para dados fictícios de demonstração (seed); nunca para dados reais
  exemplo boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table public.territorios (
  -- código IBGE: município com 7 dígitos, UF com 2 dígitos, Brasil = '1'
  codigo text primary key check (codigo ~ '^[0-9]+$'),
  nome text not null,
  nivel public.nivel_territorial not null,
  uf text check (uf ~ '^[A-Z]{2}$')
);

create table public.indicadores (
  codigo text primary key check (codigo ~ '^[a-z0-9_]+$'),
  eixo public.eixo not null,
  nome text not null,
  descricao text not null,
  unidade text not null,
  fonte_codigo text not null references public.fontes (codigo),
  granularidade public.granularidade not null default 'anual',
  -- menor nível territorial em que a fonte publica o dado (ex.: 'estado' se não há municipal)
  nivel_territorial public.nivel_territorial not null,
  formula text not null default '',
  como_ler text not null default '',
  limitacoes text not null default '',
  casas_decimais smallint not null default 0 check (casas_decimais between 0 and 4),
  ordem smallint not null default 0,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table public.cargas (
  id bigint generated always as identity primary key,
  fonte_codigo text not null references public.fontes (codigo),
  inicio timestamptz not null default now(),
  fim timestamptz,
  status public.status_carga not null default 'em_andamento',
  linhas integer not null default 0 check (linhas >= 0),
  erros text,
  constraint cargas_fim_chk check ((status = 'em_andamento') = (fim is null))
);

create table public.valores (
  indicador_codigo text not null references public.indicadores (codigo) on delete cascade,
  territorio_codigo text not null references public.territorios (codigo),
  -- primeiro dia do período de referência (anual: 1º de janeiro; mensal: dia 1 do mês)
  periodo date not null,
  valor numeric,
  situacao public.situacao_valor not null default 'ok',
  observacao text,
  -- quando o valor mudou pela última vez (a última verificação fica em cargas.fim)
  atualizado_em timestamptz not null default now(),
  carga_id bigint references public.cargas (id) on delete set null,
  primary key (indicador_codigo, territorio_codigo, periodo),
  -- valor só existe quando a situação é 'ok'; suprimido nunca vira zero
  constraint valores_situacao_chk check ((situacao = 'ok') = (valor is not null)),
  constraint valores_periodo_chk check (extract(day from periodo) = 1)
);

create trigger fontes_atualizado_em before update on public.fontes
  for each row execute function interno.tocar_atualizado_em();
create trigger indicadores_atualizado_em before update on public.indicadores
  for each row execute function interno.tocar_atualizado_em();

-- Índices (consultas por eixo, indicador e período) ---------------------------------------

create index indicadores_eixo_ordem_idx on public.indicadores (eixo, ordem) where ativo;
create index indicadores_fonte_idx on public.indicadores (fonte_codigo);
create index valores_indicador_periodo_idx on public.valores (indicador_codigo, periodo desc);
create index valores_territorio_periodo_idx on public.valores (territorio_codigo, periodo desc);
create index valores_carga_idx on public.valores (carga_id);
create index cargas_fonte_inicio_idx on public.cargas (fonte_codigo, inicio desc);

-- Territórios de referência (códigos conferidos na API de localidades do IBGE) -----------

insert into public.territorios (codigo, nome, nivel, uf) values
  ('2203909', 'Floriano', 'municipio', 'PI'),
  ('22', 'Piauí', 'estado', 'PI'),
  ('1', 'Brasil', 'pais', null);

-- Permissões e RLS ------------------------------------------------------------------------
-- Leitura pública só do que é apresentado; ninguém escreve pela API pública.
-- A escrita da ingestão acontece apenas pelas funções public.ingestao_* (próxima migração).

alter table public.fontes enable row level security;
alter table public.territorios enable row level security;
alter table public.indicadores enable row level security;
alter table public.valores enable row level security;
alter table public.cargas enable row level security;

revoke all on public.fontes, public.territorios, public.indicadores, public.valores,
  public.cargas from anon, authenticated;

grant select on public.fontes, public.territorios, public.indicadores, public.valores
  to anon, authenticated;
-- cargas: só as colunas de status; mensagens de erro ficam restritas
grant select (id, fonte_codigo, inicio, fim, status, linhas) on public.cargas
  to anon, authenticated;

create policy leitura_publica on public.fontes for select to anon, authenticated using (true);
create policy leitura_publica on public.territorios for select to anon, authenticated using (true);
create policy leitura_publica on public.indicadores for select to anon, authenticated using (true);
create policy leitura_publica on public.valores for select to anon, authenticated using (true);
create policy leitura_publica on public.cargas for select to anon, authenticated using (true);

-- Views para o front (security_invoker: respeitam as permissões de quem consulta) ---------

-- Série completa de valores, com metadados do indicador, território e fonte.
create view public.v_valores with (security_invoker = true) as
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
  f.exemplo
from public.valores v
join public.indicadores i on i.codigo = v.indicador_codigo
join public.territorios t on t.codigo = v.territorio_codigo
join public.fontes f on f.codigo = i.fonte_codigo
where i.ativo;

-- Valor mais recente de cada indicador em cada território (cards de resumo).
create view public.v_indicadores_recentes with (security_invoker = true) as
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
  f.exemplo
from public.valores v
join public.indicadores i on i.codigo = v.indicador_codigo
join public.territorios t on t.codigo = v.territorio_codigo
join public.fontes f on f.codigo = i.fonte_codigo
where i.ativo
order by v.indicador_codigo, v.territorio_codigo, v.periodo desc;

-- Situação de cada fonte (página de status dos dados).
create view public.v_status_fontes with (security_invoker = true) as
select
  f.codigo,
  f.nome,
  f.orgao,
  f.url,
  f.periodicidade,
  f.exemplo,
  (select max(c.fim) from public.cargas c
    where c.fonte_codigo = f.codigo and c.status = 'sucesso') as ultima_carga_em,
  (select c.status from public.cargas c
    where c.fonte_codigo = f.codigo order by c.inicio desc limit 1) as status_ultima_tentativa
from public.fontes f;

-- O Supabase concede tudo ao anon por padrão em objetos novos; as views ficam só leitura.
revoke all on public.v_valores, public.v_indicadores_recentes, public.v_status_fontes
  from anon, authenticated;
grant select on public.v_valores, public.v_indicadores_recentes, public.v_status_fontes
  to anon, authenticated;

commit;
