#!/usr/bin/env bash
# Runs the RLS / database security regression tests against a throwaway local
# PostgreSQL database that mirrors the live schema.
#
# Usage: PGHOST=... PGPORT=... PGUSER=postgres scripts/test-rls.sh
# Requires PostgreSQL 15+ client and server. Never point this at production:
# it drops and recreates the database named in $RLS_TEST_DB.
set -euo pipefail

DB="${RLS_TEST_DB:-alloysphere_rls_test}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MIG="$ROOT/supabase/migrations"
TESTS="$ROOT/supabase/tests/rls"
PSQL=(psql -v ON_ERROR_STOP=1 -q -X)

# Migrations applied to the live project (per its migration history), plus the
# objects that were created there outside migrations.
LIVE_SET=(
  00001_enums_and_extensions.sql 00002_profiles.sql 00003_startups.sql 00004_workspaces.sql
  00005_opportunities.sql 00006_community.sql 00007_messaging.sql 00008_notifications.sql
  00009_documents.sql 00010_investors.sql 00011_social.sql 00012_skills_badges.sql
  00013_analytics.sql 00014_search.sql 00015_views.sql 00016_triggers.sql
  00017_rls_policies.sql 00018_storage.sql 00019_fix_pipeline_view.sql
  20260611000019_realtime.sql 20260611000020_post_enhancements.sql
  20260611000021_roadmap_enhancements.sql 20260611000022_startup_likes_and_rankings.sql
  20260611135202_00023_secure_profile_rls.sql 20260611150252_00024_notification_triggers.sql
  20260611163000_00026_profile_startup_documents.sql 20260611163500_00027_data_room.sql
  20260613000030_fix_startup_likes_rls.sql 20260626000001_pitch_requests.sql
)

dropdb --if-exists "$DB" >/dev/null
createdb "$DB"

"${PSQL[@]}" -d "$DB" -f "$TESTS/00_supabase_stub.sql"
# 00015/00019 fail on replay (they reference applications.created_at, which
# does not exist); the live view definition is recreated in 10_live_extras.sql.
TOLERATED="00015_views.sql 00019_fix_pipeline_view.sql"
for f in "${LIVE_SET[@]}"; do
  if [[ " $TOLERATED " == *" $f "* ]]; then
    psql -q -X -d "$DB" -f "$MIG/$f" >/dev/null 2>&1 || true
  else
    "${PSQL[@]}" -d "$DB" -f "$MIG/$f" >/dev/null 2>&1 || { echo "Failed applying $f"; "${PSQL[@]}" -d "$DB" -f "$MIG/$f" >/dev/null; }
  fi
done
"${PSQL[@]}" -d "$DB" -f "$TESTS/10_live_extras.sql"
"${PSQL[@]}" -d "$DB" -f "$TESTS/15_test_helpers.sql"

# Baseline: prove the vulnerabilities exist before the fix.
"${PSQL[@]}" -d "$DB" -f "$TESTS/20_seed.sql" >/dev/null
echo "== Before hardening (expected: vulnerabilities present) =="
"${PSQL[@]}" -d "$DB" -v strict=0 -f "$TESTS/30_security_tests.sql" | tail -n 1

# Apply the hardening migration twice to prove it is idempotent.
"${PSQL[@]}" -d "$DB" -f "$MIG/20261204000034_security_hardening.sql" >/dev/null
"${PSQL[@]}" -d "$DB" -f "$MIG/20261204000034_security_hardening.sql" >/dev/null

echo "== After hardening =="
"${PSQL[@]}" -d "$DB" -v strict=1 -f "$TESTS/30_security_tests.sql"

# Later live migrations, then the talent experience migration (00041): apply
# it twice to prove it re-runs, then test.
for f in 20261204000035 20261204000036 20261204000037 20261204000038 20261204000040; do
  "${PSQL[@]}" -d "$DB" -f "$(ls "$MIG"/${f}_*.sql)" >/dev/null 2>&1
done
# Investor-ready migration (20261206100041; 035-037 were applied above;
# runs before the talent tests, which change seed rows):
# apply it twice to prove it re-runs, then the workflow and investor-ready
# tests (each runs in a rolled-back transaction).
"${PSQL[@]}" -d "$DB" -f "$MIG/20261206100041_investor_ready_fundraising.sql" >/dev/null
"${PSQL[@]}" -d "$DB" -f "$MIG/20261206100041_investor_ready_fundraising.sql" >/dev/null

echo "== Workflow tests =="
"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/tests/workflows/40_workflow_tests.sql" | tail -n 1
echo "== Investor-ready tests =="
"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/tests/workflows/50_investor_ready_tests.sql" | tail -n 1

"${PSQL[@]}" -d "$DB" -f "$MIG/20261206000041_talent_experience.sql" >/dev/null 2>&1
"${PSQL[@]}" -d "$DB" -f "$MIG/20261206000041_talent_experience.sql" >/dev/null 2>&1
echo "== Talent experience (00041) =="
"${PSQL[@]}" -d "$DB" -v strict=1 -f "$TESTS/40_talent_experience_tests.sql"

# Growth features (20261207000042): apply twice to prove it re-runs, then test.
"${PSQL[@]}" -d "$DB" -f "$MIG/20261207000042_growth_features.sql" >/dev/null 2>&1
"${PSQL[@]}" -d "$DB" -f "$MIG/20261207000042_growth_features.sql" >/dev/null 2>&1
echo "== Growth features (00042) =="
"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/tests/workflows/60_growth_tests.sql" | tail -n 1

# Security guide fixes (00043), then AI automation (00044): apply 00044 twice
# to prove it re-runs, then test.
"${PSQL[@]}" -d "$DB" -f "$MIG/20261210000043_security_guide_fixes.sql" >/dev/null 2>&1
"${PSQL[@]}" -d "$DB" -f "$MIG/20261222000044_ai_automation.sql" >/dev/null 2>&1
"${PSQL[@]}" -d "$DB" -f "$MIG/20261222000044_ai_automation.sql" >/dev/null
echo "== AI automation (00044) =="
"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/tests/workflows/70_ai_automation_tests.sql" | tail -n 1

# Investor saved notifications (00045): apply twice, then test.
"${PSQL[@]}" -d "$DB" -f "$MIG/20261222000045_investor_saved_only.sql" >/dev/null
"${PSQL[@]}" -d "$DB" -f "$MIG/20261222000045_investor_saved_only.sql" >/dev/null
echo "== Workflow sync (00045) =="
"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/tests/workflows/80_workflow_sync_tests.sql" | tail -n 1

# Team size follows the members (00046): apply twice, then test.
"${PSQL[@]}" -d "$DB" -f "$MIG/20261222000046_team_size_follows_members.sql" >/dev/null
"${PSQL[@]}" -d "$DB" -f "$MIG/20261222000046_team_size_follows_members.sql" >/dev/null
echo "== Team size (00046) =="
"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/tests/workflows/90_team_size_tests.sql" | tail -n 1

# Task rules (00047): apply twice, then test.
"${PSQL[@]}" -d "$DB" -f "$MIG/20261226000047_task_rules.sql" >/dev/null
"${PSQL[@]}" -d "$DB" -f "$MIG/20261226000047_task_rules.sql" >/dev/null
echo "== Task rules (00047) =="
"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/tests/workflows/100_task_rules_tests.sql" | tail -n 1

# Fundraising amounts (00048): apply twice, then test.
"${PSQL[@]}" -d "$DB" -f "$MIG/20261227000048_fundraising_amounts.sql" >/dev/null
"${PSQL[@]}" -d "$DB" -f "$MIG/20261227000048_fundraising_amounts.sql" >/dev/null
echo "== Fundraising amounts (00048) =="
"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/tests/workflows/110_fundraising_amounts_tests.sql" | tail -n 1

# Who can apply, and what applicants hear when a role is deleted (00049): apply twice, then test.
"${PSQL[@]}" -d "$DB" -f "$MIG/20270101000049_who_can_apply.sql" >/dev/null
"${PSQL[@]}" -d "$DB" -f "$MIG/20270101000049_who_can_apply.sql" >/dev/null
echo "== Who can apply (00049) =="
"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/tests/workflows/120_who_can_apply_tests.sql" | tail -n 1

# Founder and co-founder names (00050): apply twice, then test.
"${PSQL[@]}" -d "$DB" -f "$MIG/20270101000050_founder_names.sql" >/dev/null
"${PSQL[@]}" -d "$DB" -f "$MIG/20270101000050_founder_names.sql" >/dev/null
echo "== Founder names (00050) =="
"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/tests/workflows/130_founder_names_tests.sql" | tail -n 1

# Reports and deleting your own message (00051): apply twice, then test.
"${PSQL[@]}" -d "$DB" -f "$MIG/20270101000051_reports_and_message_delete.sql" >/dev/null
"${PSQL[@]}" -d "$DB" -f "$MIG/20270101000051_reports_and_message_delete.sql" >/dev/null
echo "== Reports and message delete (00051) =="
"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/tests/workflows/140_reports_and_message_delete_tests.sql" | tail -n 1

# Startup score stays up to date (00052): apply twice, then test.
"${PSQL[@]}" -d "$DB" -f "$MIG/20270101000052_startup_score.sql" >/dev/null
"${PSQL[@]}" -d "$DB" -f "$MIG/20270101000052_startup_score.sql" >/dev/null
echo "== Startup score (00052) =="
"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/tests/workflows/150_startup_score_tests.sql" | tail -n 1

# Repeated and missing notifications, reply time (00053): apply twice, then test.
"${PSQL[@]}" -d "$DB" -f "$MIG/20270101000053_notification_gaps.sql" >/dev/null
"${PSQL[@]}" -d "$DB" -f "$MIG/20270101000053_notification_gaps.sql" >/dev/null
echo "== Notification gaps (00053) =="
"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/tests/workflows/160_notification_gaps_tests.sql" | tail -n 1

# AI edits to profiles, startups, updates and roles (00054): apply twice, then test.
"${PSQL[@]}" -d "$DB" -f "$MIG/20270101000054_ai_edits.sql" >/dev/null
"${PSQL[@]}" -d "$DB" -f "$MIG/20270101000054_ai_edits.sql" >/dev/null
echo "== AI edits (00054) =="
"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/tests/workflows/170_ai_edits_tests.sql" | tail -n 1
