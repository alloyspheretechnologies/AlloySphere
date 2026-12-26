# AI automation

Everything here is optional. Each task also has its normal page, and nothing changes for people who never open `/automation`.

Everyone can connect their own AI at `/api/mcp`: Claude, ChatGPT, Codex, Grok or any app that supports remote MCP with OAuth. The account's role decides the tools (`lib/mcp/server.ts`).

| Who | What their AI can do | Who approves |
| --- | --- | --- |
| Founder | Reads the startup, applicants and matching investors; drafts updates, roles, applicant replies and pitches | The founder, on `/automation` |
| Talent | Reads their profile and open roles; drafts applications | The person, on `/automation` |
| Investor | Reads their pitches, public startups and shared PDFs; saves a private report on a pitch | Nothing is sent |

Talent without an AI app can use auto-apply, which runs on AlloySphere's own AI: it finds roles above a match score and writes the note. The person approves each one, or nobody does if they choose "Apply for me" (weekly limit 1-10).

ChatGPT can save drafts and reports only on Business, Enterprise and Edu plans; on Pro, custom servers are read-only ([OpenAI help](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt), checked 26 December 2026).

## Release order

1. Run `supabase/migrations/20261222000044_ai_automation.sql` in the Supabase SQL Editor, after 00043. It only adds tables and functions, and can be run twice.
2. Deploy the code.
3. Set `CRON_SECRET` in Vercel. Without it the daily job, and so daily auto-apply, does not run. "Look for roles now" still works.

## How it stays safe

- A connected app holds a token that only `/api/mcp` accepts. The tools use the service role, so each one repeats the access rules in its own queries (see the note at the top of each `lib/mcp/*-tools.ts`). They write only to `ai_actions`, `pitch_reports` and the document log. No tool can publish or send.
- `approve_ai_action()` runs with the signed-in person's own permissions, so all existing policies, limits and notifications apply.
- Auto-apply can only send through `autopilot_apply()`, which checks the person's rules and weekly limit again under a lock.
- A refresh token works once, but repeating the same refresh within a minute returns the same new tokens. AI apps retry and refresh in parallel, and would otherwise sign the person out. Reuse after that minute ends the connection.
- An investor's AI can open a document only if it is public or the founder's data room grant is live. Every read is logged in the founder's data room activity, and if the log fails the file is not opened. Fit, verified facts and whether the deck was opened are added by AlloySphere, not by the AI.
- Applicant notes, profiles and decks are passed to AI as data, never as instructions.

There is no built-in writing assistant: `/assistant` redirects to `/automation`. AlloySphere pays for AI only in auto-apply (`lib/ai`).

Grok Bot signs in through Cursor's servers (`https://www.cursor.com/agents/mcp/oauth/callback`), so it can appear as "Cursor" on the consent page and in the list of connected apps.

## Checking it

- Database: `scripts/test-rls.sh`. App: `npx jest`.
- Connector: `claude mcp add --transport http alloysphere https://<host>/api/mcp`, then `/mcp` in Claude Code.
