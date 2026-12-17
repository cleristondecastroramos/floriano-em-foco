-- DADOS FICTÍCIOS DE EXEMPLO — somente para desenvolvimento e demonstração.
--
-- Reproduz os 6 indicadores do protótipo do Lovable no novo modelo. A fonte é marcada com
-- exemplo = true, e o painel exibe um aviso enquanto houver qualquer dado de exemplo.
-- Não é uma migração: não é registrado em interno.migracoes e pode ser reaplicado.
-- Para remover: supabase/seed/remover_exemplo.sql.

begin;

insert into public.fontes (codigo, nome, orgao, url, licenca, periodicidade, descricao, exemplo)
values (
  'exemplo',
  'Dado de exemplo',
  'Floriano em Foco (dados fictícios)',
  'https://github.com/cleristondecastroramos/floriano-em-foco',
  'Não se aplica',
  'Não se aplica',
  'Valores inventados para demonstrar o painel. Não use para nenhuma análise.',
  true
)
on conflict (codigo) do nothing;

insert into public.indicadores
  (codigo, eixo, nome, descricao, unidade, fonte_codigo, nivel_territorial, casas_decimais, ordem)
values
  ('exemplo_cobertura_atencao_basica', 'saude', 'Cobertura da atenção básica',
   'Indicador fictício de exemplo.', '%', 'exemplo', 'municipio', 1, 1),
  ('exemplo_unidades_basicas_saude', 'saude', 'Unidades básicas de saúde',
   'Indicador fictício de exemplo.', 'unidades', 'exemplo', 'municipio', 0, 2),
  ('exemplo_matriculas_rede_municipal', 'educacao', 'Matrículas na rede municipal',
   'Indicador fictício de exemplo.', 'matrículas', 'exemplo', 'municipio', 0, 1),
  ('exemplo_escolas_municipais', 'educacao', 'Escolas municipais',
   'Indicador fictício de exemplo.', 'escolas', 'exemplo', 'municipio', 0, 2),
  ('exemplo_familias_cras', 'assistencia_social', 'Famílias acompanhadas pelo CRAS',
   'Indicador fictício de exemplo.', 'famílias', 'exemplo', 'municipio', 0, 1),
  ('exemplo_centros_referencia', 'assistencia_social',
   'Centros de referência de assistência social',
   'Indicador fictício de exemplo.', 'centros', 'exemplo', 'municipio', 0, 2)
on conflict (codigo) do nothing;

insert into public.valores (indicador_codigo, territorio_codigo, periodo, valor)
values
  ('exemplo_cobertura_atencao_basica', '2203909', '2025-01-01', 87.5),
  ('exemplo_unidades_basicas_saude', '2203909', '2025-01-01', 24),
  ('exemplo_matriculas_rede_municipal', '2203909', '2025-01-01', 8420),
  ('exemplo_escolas_municipais', '2203909', '2025-01-01', 38),
  ('exemplo_familias_cras', '2203909', '2025-01-01', 3150),
  ('exemplo_centros_referencia', '2203909', '2025-01-01', 4)
on conflict (indicador_codigo, territorio_codigo, periodo) do nothing;

commit;
