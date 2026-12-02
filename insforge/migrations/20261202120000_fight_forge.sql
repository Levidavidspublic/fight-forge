-- Fight Forge domain tables for InsForge.
-- InsForge already provides auth.users, auth.uid(), and the anon and
-- authenticated roles. This file does not create them and does not create the
-- Floot password tables (users, sessions, user_passwords, login_attempts,
-- password_reset_codes).
--
-- user_id is uuid, not the integer Floot used, because InsForge user ids are
-- auth.users.id values. The other columns match helpers/schema.tsx.
-- technique_key lists match helpers/techniqueLibrary.tsx.

CREATE TABLE public.reference_poses (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  technique_key text NOT NULL,
  pose jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT reference_poses_user_technique UNIQUE (user_id, technique_key),
  CONSTRAINT reference_poses_technique_key_known CHECK (
    technique_key IN (
      'fighting-stance', 'jab', 'cross', 'lead-hook', 'rear-uppercut',
      'front-kick', 'roundhouse-kick', 'rear-knee', 'horizontal-elbow', 'slip',
      'sprawl', 'double-leg', 'hip-escape', 'bridge', 'technical-stand-up'
    )
  )
);

CREATE TABLE public.attempts (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  technique_key text NOT NULL,
  discipline text NOT NULL,
  score integer NOT NULL,
  balance integer NOT NULL,
  timing integer NOT NULL,
  extension integer NOT NULL,
  guard integer NOT NULL,
  weakest text NOT NULL,
  segments jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attempts_technique_key_known CHECK (
    technique_key IN (
      'fighting-stance', 'jab', 'cross', 'lead-hook', 'rear-uppercut',
      'front-kick', 'roundhouse-kick', 'rear-knee', 'horizontal-elbow', 'slip',
      'sprawl', 'double-leg', 'hip-escape', 'bridge', 'technical-stand-up'
    )
  ),
  CONSTRAINT attempts_discipline_known CHECK (discipline IN ('striking', 'grappling')),
  CONSTRAINT attempts_score_range CHECK (score BETWEEN 0 AND 100),
  CONSTRAINT attempts_balance_range CHECK (balance BETWEEN 0 AND 100),
  CONSTRAINT attempts_timing_range CHECK (timing BETWEEN 0 AND 100),
  CONSTRAINT attempts_extension_range CHECK (extension BETWEEN 0 AND 100),
  CONSTRAINT attempts_guard_range CHECK (guard BETWEEN 0 AND 100),
  CONSTRAINT attempts_weakest_known CHECK (weakest IN ('balance', 'timing', 'extension', 'guard'))
);

CREATE INDEX attempts_user_created_idx
  ON public.attempts (user_id, created_at DESC, id DESC);

ALTER TABLE public.reference_poses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attempts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.reference_poses FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.attempts FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE ON TABLE public.reference_poses TO authenticated;
GRANT SELECT, INSERT ON TABLE public.attempts TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- Signed-in users can read every reference pose. Writes stay on the owner's rows.
CREATE POLICY reference_poses_select_signed_in
  ON public.reference_poses
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY reference_poses_insert_own
  ON public.reference_poses
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY reference_poses_update_own
  ON public.reference_poses
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Attempts are visible only to the user who recorded them.
CREATE POLICY attempts_select_own
  ON public.attempts
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY attempts_insert_own
  ON public.attempts
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());
