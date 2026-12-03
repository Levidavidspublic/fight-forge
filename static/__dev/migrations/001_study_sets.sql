CREATE TABLE IF NOT EXISTS public.study_sets (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  material text NOT NULL CHECK (char_length(material) BETWEEN 1 AND 24000),
  mode text NOT NULL CHECK (mode IN ('ai', 'stub')),
  content jsonb NOT NULL
);

CREATE INDEX IF NOT EXISTS study_sets_user_latest_idx ON public.study_sets (user_id, id DESC);
