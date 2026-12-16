CREATE TABLE public.indicadores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  eixo text NOT NULL CHECK (eixo IN ('saude', 'educacao', 'assistencia_social')),
  nome text NOT NULL,
  valor numeric NOT NULL,
  unidade text NOT NULL,
  ano integer NOT NULL,
  fonte text NOT NULL,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.indicadores TO anon, authenticated;
GRANT ALL ON public.indicadores TO service_role;
ALTER TABLE public.indicadores ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Leitura publica dos indicadores" ON public.indicadores FOR SELECT TO anon, authenticated USING (true);
CREATE INDEX indicadores_eixo_ano_id_idx ON public.indicadores (eixo, ano DESC, id);
INSERT INTO public.indicadores (eixo, nome, valor, unidade, ano, fonte) VALUES
  ('saude', 'Cobertura da atenção básica', 87.5, '%', 2025, 'dado de exemplo'),
  ('saude', 'Unidades básicas de saúde', 24, 'unidades', 2025, 'dado de exemplo'),
  ('educacao', 'Matrículas na rede municipal', 8420, 'matrículas', 2025, 'dado de exemplo'),
  ('educacao', 'Escolas municipais', 38, 'escolas', 2025, 'dado de exemplo'),
  ('assistencia_social', 'Famílias acompanhadas pelo CRAS', 3150, 'famílias', 2025, 'dado de exemplo'),
  ('assistencia_social', 'Centros de referência de assistência social', 4, 'centros', 2025, 'dado de exemplo');