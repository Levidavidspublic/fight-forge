# Fight Forge architecture (RUN 5, 2026-11-26)
- Auth: InsForge email/password through lib/insforge.ts. Floot users, sessions, user_passwords, login_attempts, and password_reset_codes are not in the new schema (archived under _to_delete/). Five bad passwords in 15 minutes lock that address on this browser for 15 minutes. The shared login_attempts table is not recreated.
- Tables: reference_poses (user_id uuid, technique_key, pose jsonb; one per move), attempts (score + balance/timing/extension/guard, weakest, segments). Attempts are visible only to their owner. Signed-in users can read reference poses.
- Moves library: helpers/techniqueLibrary (15 built-in, striking/grappling, EN/HE). No syllabus, no belts.
- Pose: helpers/readMovement (MediaPipe from jsdelivr CDN, on device) -> helpers/corePose (Form Coach compare) -> helpers/techniqueScore (breakdown; weights EXTRAPOLATED). Videos never leave the device; only landmarks/scores saved.
- i18n: helpers/i18n + helpers/ffStrings, document dir set to rtl for Hebrew.
- Pages: / (library), /technique/:key (reference + rep + result), /history, /account, /login, /register. Layout [AppShell, UserRoute].
- Examples (dev only): pages/*.__example.tsx, components/ScoreCard.example.tsx.
- Never: Floot AI, payments, publishing (Amit publishes after pricing).
