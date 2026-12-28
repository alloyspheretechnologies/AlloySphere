-- Lock invite_codes: public-schema table was missing RLS and anon/authenticated grants.
ALTER TABLE public.invite_codes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.invite_codes FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.invite_codes TO service_role;
