-- Tests for 20270101000050_founder_names.sql. Run by scripts/test-rls.sh after
-- the migration. Rolled back at the end. Alice owns the startup.
BEGIN;
TRUNCATE tests.results;
SELECT tests.count_is('existing startups have no names', $q$SELECT 1 FROM startups WHERE founder_name IS NOT NULL OR cofounder_names <> '{}'$q$, 0);

SET ROLE authenticated;
SELECT tests.login('a0000000-0000-0000-0000-00000000000a');
SELECT tests.allowed('the owner saves names', $$UPDATE startups SET founder_name = 'Asha Rao', cofounder_names = ARRAY['Ravi Iyer', 'Meera Das'] WHERE id = '51000000-0000-0000-0000-000000000001'$$);
SELECT tests.blocked('an empty founder name is refused', $$UPDATE startups SET founder_name = '' WHERE id = '51000000-0000-0000-0000-000000000001'$$);
SELECT tests.blocked('a very long name is refused', $$UPDATE startups SET founder_name = repeat('a', 81) WHERE id = '51000000-0000-0000-0000-000000000001'$$);
SELECT tests.blocked('eleven co-founders are refused', $$UPDATE startups SET cofounder_names = array_fill('A'::text, ARRAY[11]) WHERE id = '51000000-0000-0000-0000-000000000001'$$);
SELECT tests.allowed('names can be removed', $$UPDATE startups SET founder_name = NULL, cofounder_names = '{}' WHERE id = '51000000-0000-0000-0000-000000000001'$$);
SELECT tests.login('d0000000-0000-0000-0000-00000000000d');
SELECT tests.blocked('another founder cannot change them', $$UPDATE startups SET founder_name = 'Someone' WHERE id = '51000000-0000-0000-0000-000000000001'$$);
RESET ROLE;

SELECT CASE WHEN ok THEN ' PASS ' ELSE '*FAIL*' END AS result, name, expected, outcome FROM tests.results ORDER BY seq;
SELECT count(*) FILTER (WHERE ok) AS passed, count(*) FILTER (WHERE NOT ok) AS failed, count(*) AS total FROM tests.results \gset
\echo :passed passed, :failed failed, :total total
DO $$ BEGIN IF EXISTS (SELECT 1 FROM tests.results WHERE NOT ok) THEN RAISE EXCEPTION 'Founder names tests failed'; END IF; END $$;

ROLLBACK;
