-- Test helpers. They run with the privileges of the CURRENT role (SECURITY
-- INVOKER), so after `SET ROLE authenticated` they see exactly what a signed-in
-- client would see through the Supabase API.
CREATE SCHEMA IF NOT EXISTS tests;
CREATE TABLE IF NOT EXISTS tests.results (seq serial, name text, expected text, outcome text, ok boolean);
GRANT USAGE ON SCHEMA tests TO anon, authenticated, service_role;
GRANT ALL ON tests.results TO anon, authenticated, service_role;
GRANT ALL ON SEQUENCE tests.results_seq_seq TO anon, authenticated, service_role;

-- Run a statement; return 'error: ...' if it raised, else the affected/returned row count.
CREATE OR REPLACE FUNCTION tests.try(p_sql text) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE n bigint;
BEGIN
  EXECUTE p_sql;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n::text;
EXCEPTION WHEN others THEN
  RETURN 'error: ' || SQLERRM;
END $$;

-- Expect the statement to be refused (error) or to affect zero rows.
CREATE OR REPLACE FUNCTION tests.blocked(p_name text, p_sql text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE r text := tests.try(p_sql);
BEGIN
  INSERT INTO tests.results(name, expected, outcome, ok)
  VALUES (p_name, 'blocked', r, r LIKE 'error:%' OR r = '0');
END $$;

-- Expect the statement to succeed and affect at least one row.
CREATE OR REPLACE FUNCTION tests.allowed(p_name text, p_sql text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE r text := tests.try(p_sql);
BEGIN
  INSERT INTO tests.results(name, expected, outcome, ok)
  VALUES (p_name, 'allowed', r, r NOT LIKE 'error:%' AND r <> '0');
END $$;

-- Expect SELECT count(*) of a query to equal a value.
CREATE OR REPLACE FUNCTION tests.count_is(p_name text, p_sql text, p_expected bigint) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE n bigint; err text;
BEGIN
  BEGIN
    EXECUTE 'SELECT count(*) FROM (' || p_sql || ') q' INTO n;
  EXCEPTION WHEN others THEN
    err := SQLERRM;
  END;
  INSERT INTO tests.results(name, expected, outcome, ok)
  VALUES (p_name, 'count=' || p_expected, coalesce('count=' || n, 'error: ' || err), n IS NOT DISTINCT FROM p_expected);
END $$;

GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA tests TO anon, authenticated, service_role;

-- Switch identity like a Supabase client request.
CREATE OR REPLACE FUNCTION tests.login(p_uid uuid) RETURNS void
LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), false),
         set_config('request.jwt.claim.role', CASE WHEN p_uid IS NULL THEN 'anon' ELSE 'authenticated' END, false);
$$;
