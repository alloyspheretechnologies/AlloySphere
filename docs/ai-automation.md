# AI automation

Everything here is optional. Each task also has its normal page, and nothing changes for people who never open `/automation`.

| Who | What AI does | Who approves |
| --- | --- | --- |
| Founder | Their own AI, connected at `/api/mcp` (Claude, ChatGPT, Codex, Grok or any app that supports remote MCP with OAuth), drafts updates, roles, applicant replies and investor pitches | The founder, on `/automation` |
| Talent | Auto-apply finds roles above a match score and writes the note | The person, or nobody if they choose "Apply for me" (weekly limit 1-10) |
| Investor | Writes a private report on a pitch | Nothing is sent |

## Release order

1. Run `supabase/migrations/20261222000044_ai_automation.sql` in the Supabase SQL Editor, after 00043. It only adds tables and functions, and can be run twice.
2. Deploy the code.
3. Set `CRON_SECRET` in Vercel. Without it the daily job, and so daily auto-apply, does not run. "Look for roles now" still works.
4. Set `GEMINI_PAID_TIER=true` only after turning on billing for the Gemini key's Google project. Until then reports leave out the deck file: Google's terms let it use and review what the free tier receives.

## How it stays safe

- A connected app holds a token that only `/api/mcp` accepts. Its tools read the founder's own startup data and save rows in `ai_actions`. No tool can publish or send.
- `approve_ai_action()` runs with the signed-in person's own permissions, so all existing policies, limits and notifications apply.
- Auto-apply can only send through `autopilot_apply()`, which checks the person's rules and weekly limit again under a lock.
- Reports are written from what the investor may already read. Reading a deck is logged in the founder's data room activity. Fit and verified facts are plain rules, not AI.
- Applicant notes, profiles and decks are passed to AI as data, never as instructions.

There is no built-in writing assistant: `/assistant` redirects to `/automation`. AlloySphere pays for AI only in pitch reports and auto-apply (`lib/ai`).

Grok Bot signs in through Cursor's servers (`https://www.cursor.com/agents/mcp/oauth/callback`), so it can appear as "Cursor" on the consent page and in the list of connected apps.

## Checking it

- Database: `scripts/test-rls.sh`. App: `npx jest`.
- Connector: `claude mcp add --transport http alloysphere https://<host>/api/mcp`, then `/mcp` in Claude Code.
