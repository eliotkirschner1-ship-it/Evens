# Evens

A friends-first sports bet tracker. Accounts, friend codes, drafted challenges, an open board, live scores and lines. Evens only records who owes whom. It never holds or moves money.

## What's in here
- `public/` the website (plain HTML/JS, no build step)
- `api/scores.js` serverless function that pulls ESPN scoreboards (NFL, college football, NBA, NHL, MLB, UFC), normalizes them, and caches for 15 seconds
- `lib/espn.js` the normalizer (tested: `npm test`)
- `supabase/schema.sql` tables, sign-up trigger, friend-code and take-bet functions, row level security, realtime

## Deploy (about 15 minutes, free tiers)
1. **Supabase**: create a project at supabase.com. Open SQL Editor, paste `supabase/schema.sql`, run it.
2. In Supabase, Project Settings > API: copy the Project URL and the `anon` public key into `public/config.js`.
3. Supabase > Authentication > Providers > Email: for testing, turn off "Confirm email" so sign-up logs in right away. Turn it back on before real users, and set Authentication > URL Configuration > Site URL to your site address.
4. **Vercel**: push this folder to a GitHub repo, import it at vercel.com, deploy. No settings needed (`vercel.json` points at `public/`).
5. Open the site, create an account, give a friend your code.

Try the UI with no backend: open `public/index.html` through any static server with `?mock=1`.

## How live scores work
The browser calls `/api/scores` every 15 seconds while any game is live (60 seconds otherwise, paused when the tab is hidden). Vercel caches the response for 15 seconds, so a thousand users cost about four ESPN calls a minute. When a game goes final, each bettor's browser writes the final score onto the bet, so results survive after ESPN drops the game. Bets on games grade and settle themselves. Player props still need a manual score entry and a confirm from the other person.

ESPN's scoreboard is an unofficial public endpoint with no SLA or license for commercial use. Before charging money, move to a licensed provider (for example Sportradar or The Odds API). Only `lib/espn.js` needs to change.

## Player props (optional, needs an odds key)
Open a game, tap **Player props**, search a player, and tap a line to challenge a friend or post it to the board with that number preloaded. Lines come from The Odds API (`api/props.js`, `lib/props.js`), preferring DraftKings, then FanDuel.
1. Sign up at the-odds-api.com and copy your API key. The free plan gives 500 credits a month. Each game you open costs about 5 to 6 credits, and results are cached for 10 minutes. A paid plan ($30/month, 20,000 credits) is better for real use.
2. In Vercel: your project > Settings > Environment Variables > add `ODDS_API_KEY` with your key > Save. Then Deployments > the three dots on the latest one > Redeploy.
Without a key, the Player props button shows a "not switched on yet" message and the hand-entered prop option still works.
Props are graded by hand, not automatically: the app has no box scores, so after the game one person posts the stat and the other confirms.

## Not built yet
- The $5/year subscription. Add Stripe Checkout and a `subscriptions` table, then gate sign-in on it.
- Venmo / Cash App handles on matched bets.
- Push notifications for "your pick" and "score final".
- Anti-fraud limits on the open board.

## Legal
Friendly wagers between people, and a board where strangers take each other's bets, are regulated differently by state and country. Charging a subscription for a service built around betting can also matter. Talk to a lawyer before you launch publicly. The app avoids holding money on purpose, which helps but does not settle the question.
