# GymDay server (optional)

GymDay works fully on the phone without a server. This folder is for accounts, clubs and the AI, on [Supabase](https://supabase.com).

| File | What it is |
|---|---|
| `gymday-supabase-setup.sql` | The whole database: tables, row-level security and functions. Run it in a new project's SQL Editor. It is safe to run again, and it brings a server made with an older copy of it up to date. |
| `functions/gd-meal-photo/index.ts` | The Edge Function for everything the AI does: meals from a photo or from words, labels, barcodes, screenshots, Ask, and Do it for me. |
| `server.js` | A stand-in for Supabase for the tests only (a real Postgres in memory, through PGlite). |
| `test_*.js`, `test_fn_*.mjs` | The tests. |

## Set up

1. Run `gymday-supabase-setup.sql` in the **SQL Editor**.
2. Put your own account in the `gd_admins` table: `insert into gd_admins (user_id) values ('your user id')`. These are the people who read reports in the app.
3. In **Authentication → Email Templates**, make "Magic link or OTP" and "Confirm sign up" show the 6-digit code with `{{ .Token }}`.
4. Create the Edge Function `gd-meal-photo` with `functions/gd-meal-photo/index.ts`.
5. Add the secret `ANTHROPIC_API_KEY` under **Edge Functions → Secrets**.
6. In the app, fill in `config.js` or tap **Settings → Connect the GymDay server**, with the project URL and its **publishable** key. Never put the secret key in the app.
7. If your app is in a store, put its address into `gd_wk_links` (`platform` is `android` or `ios`, then `url`, and `shown` true). A friend on an older version who is asked to work in is then told where the update is.

Optional secrets:

| Secret | What it does |
|---|---|
| `USDA_API_KEY` | A free data.gov key, for barcodes in the USDA's list of branded foods |
| `GD_GEN` | `5.6` uses Claude Sonnet 5.6 and Opus 5.6 in place of the 5.5 models |
| `GD_AI_MODEL`, `GD_ASK_MODEL`, `GD_CHECK_MODEL` | Another model for the quick reads, for Ask, and for the second look at an unsure answer |

Each person has a daily limit (40 AI reads, 30 questions), and all accounts together have one too (1,500 a day). An account in the `gd_ai_free` table has no daily limit.

## Who can read what

- The app never reads a table directly. Row-level security is on for every table, and people can only call the functions listed at the end of the setup file.
- A person's log is read only by that person. Clubs see what each person chose: everything, a summary, or nothing.
- Someone you blocked sees nothing of yours, and is never told.

## Test

Needs Node 22.6 or newer.

```bash
npm install
npm test
```
