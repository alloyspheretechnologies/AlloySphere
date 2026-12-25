# Improvement loop log

North star: successful connections per week (applicant accepted, co-founder matched, or pitch request accepted).
First group: engineering students with a working prototype and too few people to finish it.

Scores are 0-10, weighted 25/20/20/15/10/10 for A first-session value, B weekly return, C difference, D trust and reliability, E built-in growth, F revenue path. From loop 1 they are **expected** scores for this branch, based on tests in a private copy. None of this is live and no real user has tried it. **The live site stays at 2.6** until it ships.

| Loop | Change | A | B | C | D | E | F | Total |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Start | Live site, 25 Dec 2026 | 3 | 2 | 3 | 4 | 1 | 1 | 2.55 |
| 1 | Shared links work, hand-posted progress is public | 3 | 2 | 3.5 | 4.5 | 2 | 1 | 2.83 |
| 2 | First session leads to a shared teammate role | 5 | 2 | 3.5 | 4.5 | 2 | 1 | 3.33 |
| 3 | Public pages invite the next builder | 5 | 2 | 3.5 | 4.5 | 3 | 1 | 3.43 |
| 4 | AI connections no longer hold the server open | 5 | 2 | 3.5 | 5 | 3 | 1 | 3.50 |

Fixes are compared as impact x confidence / effort, each 1-5. These are judgements.

## Loop 1: shared links and visible progress

- **Weakness:** every share opened a dead address, and updates written by hand could only be read by signed-in members.
- **Options:** copy updates to the public page (5 x 5 / 2 = 12.5, picked); make all posts public with a database change (5 x 4 / 3 = 6.7, exposes posts people wrote for members); link preview images (3 x 3 / 3 = 3).
- **Story:** a founder posts an update, shares the page, and a classmate without an account can read it.
- **Screens and data:** Community form, public startup page, progress page. No database change: it uses the existing `startup_updates` table and rules.
- **Metric:** visits to a shared page that open a role. Not measured yet, analytics is off in production.
- **Evidence:** 10 of 10 checks. With the same wrong setting as production, page, sitemap and share links used the right address. The next signed-out visitor saw a new update at once. Investor updates and unticked posts stayed private. A removed update disappeared.
- **Critique.** Investor: "A visible update is not demand." Founder: "I still have to think of something to post." Competitor: "Anyone can host a page."
- **Lesson:** public pages are cached for five minutes, so a founder's first share could have shown the old page. Posting now refreshes it.

## Loop 2: first session leads to a teammate

- **Weakness:** after sign-up, the home page asked a student for investor numbers and a pitch deck.
- **Options:** reorder setup around one role and one link (5 x 4 / 2 = 10, picked); talent search for founders (4 x 2 / 4 = 2, there are 3 talent accounts); co-founder matching (4 x 2 / 5 = 1.6).
- **Story:** a student goes from sign-up to a role they can share in one sitting.
- **Screens and data:** home, role form, public startup page, role page. No database change.
- **Metric:** share of new founders who post a role on day one.
- **Evidence:** 7 of 7 checks at phone size, from sign-up to an accepted teammate: page, unpaid role and first update in 8 clicks, then a classmate opened the page, signed up, returned to the same role, applied and was accepted. Google's own sign-in screen was simulated.
- **First run failed 3 of 7.** One cause was a real bug: the page treated signed-out visitors as the owner, which hid "Join the team" and showed owner buttons. Fixed. The other was the test pressing the wrong button.
- **Critique.** Investor: "One scripted match proves the pipe, not the need." Founder: "My classmates are already in my WhatsApp group." Competitor: "We check college email and you don't."
- **Lesson:** unpaid roles said "pay not listed", which looks evasive. They now say "Unpaid".

## Loop 3: each page brings the next builder

- **Weakness:** a shared page brought applicants to one project and nothing back to AlloySphere.
- **Options:** invite visitors to start their own page (3 x 3 / 1 = 9, picked); "X joined the team" share card (3 x 3 / 3 = 3); referral rewards (2 x 2 / 4 = 1).
- **Story:** a classmate who is also building something starts their own page.
- **Screens and data:** signed-out view of startup and role pages. No database change.
- **Metric:** new project pages per 100 signed-out visitors.
- **Evidence:** 4 of 4 checks. Visitors see the invitation and it opens sign-up; members don't see it.
- **Critique.** Investor: "Show me the rate, not the button." Founder: "Don't distract people from my role." It sits below the role for that reason. Competitor: "Every form builder does this."

## Loop 4: AI connection timeouts

- **Weakness:** 300 five-minute timeouts in three days from one connection, which could use up the hosting allowance.
- **Options:** refuse the unused listening stream (4 x 4 / 1 = 16, picked); hide Connect your AI (4 x 5 / 2 = 10); shorten the time limit (2 x 4 / 1 = 8, still wastes time on every call).
- **Story:** a connected AI works without holding the server open.
- **Screens and data:** `/api/mcp` only.
- **Metric:** timeouts per day on `/api/mcp`, from 300 in three days to 0.
- **Evidence:** a new test failed before the change ("still open") and passed after it. That these streams caused the live timeouts is likely, not proven: the logs don't record the request type. Check the logs the day after release.
- **Critique.** Investor: "Good housekeeping, no growth." Founder: "I never noticed." Competitor: no reaction.

## Regression checks after loop 4

44 of 44 existing founder, talent and investor flows, 263 of 263 unit tests, type check, lint and production build all pass. Three of the 44 scripts were updated for wording that changed on purpose. So do the repository's 20 browser smoke and sign-in page tests.

## Why the loop stopped

Two rules were met. Loops 3 and 4 each added less than 0.3, and the next step needs real users and approval to release.

**Next weakness:** B, reason to return weekly (2). People come back when something happens to them: an applicant, a reply, a teammate. More code can't supply that before the first 15 real pages are up.
