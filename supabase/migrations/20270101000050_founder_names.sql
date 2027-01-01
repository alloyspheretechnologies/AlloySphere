-- The founder's and co-founders' names on a startup (founder's request, 1 Jan 2027).
-- Typed names, because a co-founder may not have an account. Kept apart from
-- startups.name, which is the company's name. Who can read and change them
-- follows the existing rules on startups.
-- Safe to run more than once. Existing startups stay as they are, with no names.
BEGIN;

ALTER TABLE public.startups
  ADD COLUMN IF NOT EXISTS founder_name text,
  ADD COLUMN IF NOT EXISTS cofounder_names text[] NOT NULL DEFAULT '{}';

ALTER TABLE public.startups DROP CONSTRAINT IF EXISTS startups_founder_name_length;
ALTER TABLE public.startups ADD CONSTRAINT startups_founder_name_length
  CHECK (char_length(founder_name) BETWEEN 1 AND 80);

ALTER TABLE public.startups DROP CONSTRAINT IF EXISTS startups_cofounder_names_size;
ALTER TABLE public.startups ADD CONSTRAINT startups_cofounder_names_size
  CHECK (
    cardinality(cofounder_names) <= 10
    AND array_position(cofounder_names, NULL) IS NULL
    AND char_length(array_to_string(cofounder_names, '')) <= 800
  );

COMMIT;
