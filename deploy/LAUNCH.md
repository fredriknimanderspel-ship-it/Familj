# Launch runbook — nimander.se

Status so far: code pushed to `fredriknimanderspel-ship-it/Familj` (main), DNS
`nimander.se` → Stormkit (91.98.218.209), Stormkit redirects set (`/v1/*` → Nhost,
`/*` → `/index.html`).

## A. Stormkit: build config + green deploy

1. Open https://app.stormkit.io → your app → **Environments** → **Production** → **Config** (Edit).
2. Set:
   - Build command: `npm ci && npm run build`
   - Output directory: `dist`
   - Environment variables: `VITE_NHOST_BACKEND_URL` = `https://nimander.se/v1`
3. Save. If a deployment already ran **before** you set the env var, go to
   **Deployments** → **Redeploy** (or push an empty commit: `git commit --allow-empty -m "redeploy" && git push`).
4. On **Deployments**, wait for the latest build to turn green. If it fails, click it →
   **Logs** and read the error (common: missing env var, npm ci failure).
5. Note the preview URL (e.g. `<app>.stormkit.app`) — you can open it to test before the
   custom domain's cert is ready.

## B. Stormkit: domain active

**Domains** tab → `nimander.se` should show **Active** with an SSL certificate issued
(DNS already points to Stormkit). If it says pending, wait a few minutes and refresh;
check `nslookup nimander.se` still shows 91.98.218.209.

## C. Nhost: create tables + permissions

⚠️ The office firewall blocks `*.nhost.app`, and the Hasura console lives there —
do this step from **home Wi-Fi or a phone hotspot**.

1. Go to https://app.nhost.io → your project (`dbugtcbbuhghnrntct`, eu-central-1).
2. Sidebar → **Hasura** (opens `https://dbugtcbbuhghnrntct.eu-central-1.nhost.app/console`).
3. **SQL** tab → paste and run the migrations, in order:
   - `nhost/migrations/default/20260101000000_family_planner/up.sql` (events, people, gifts, gift_budgets)
   - `nhost/migrations/default/20260102000000_events_v2/up.sql` (events v2: gift, member_ids, responsible, recurrence, parent_id, occurrence_date)
   - `nhost/migrations/default/20260103000000_shopping/up.sql` (shopping_items)
   - `nhost/migrations/default/20260104000000_secret/up.sql` (secret_items)
   - `nhost/migrations/default/20260105000000_shopping_pinned/up.sql` (shopping_items.pinned)
4. **DATA** tab → `public` schema → click **Track all** (tracks all 6 tables;
   relationships `gifts.person`, `gift_budgets.person`, `secret_items.person`, `people.gifts` appear automatically).
5. For **each** table → **Permissions** tab → role `user`:
   - **Select**: on → row filter *Without any checks* → columns: all → (optionally allow aggregations)
   - **Insert**: on → check *Without any checks* → columns: all → **Column presets**: `user_id` = `X-Hasura-User-Id`
   - **Update**: on → columns: all → row filter *Without any checks*
   - **Delete**: on → row filter *Without any checks*
   - Save each.
   - ⚠️ **Exception — `secret_items` is private per user**: for Select/Update/Delete use the row
     filter `user_id` = `X-Hasura-User-Id` (instead of "without any checks"). Insert stays the same
     (check: none, preset `user_id` = `X-Hasura-User-Id`).
6. Verify: **GRAPHQL** tab (GraphiQL) → run `{ events { id } }` — should return
   `{"data":{"events":[]}}` (not a permission error). Sign in first if GraphiQL asks.

## D. Verify the deployed app

From cmd:
```cmd
nslookup nimander.se
curl -sI https://nimander.se
curl -s -X POST https://nimander.se/v1/graphql -H "content-type: application/json" -d "{\"query\":\"{ __typename }\"}"
```
Expect: Stormkit IP; `HTTP 200` with the app HTML (title "Nimander · FamilyPlanner");
and a GraphQL JSON response from Nhost (an auth error is fine — it proves the proxy).

## E. First login & smoke test

1. Open https://nimander.se → login page with the crest → **Sign up** (your email).
2. Dashboard loads → **Calendar** → click a day → add an event → it appears.
3. Open the app in a second browser (or incognito) → sign up as your wife → add an
   event there → it appears in the first browser within a second (websocket) or ≤5 s
   (polling fallback).
4. **Birthdays** → add a person → their birthday appears on the calendar automatically.
5. **Gifts** → add a gift idea for that person → set a budget → status dropdown works.
6. **Shopping** → add "Milk / 2 L" → tick the checkbox → it sinks to the bottom; "Clear bought" removes it.
7. **Secret** → enter your login password → add a private idea → sign in as your wife in a second
   browser → her Secret list is separate and empty (row-level security + password gate).

## F. Cleanup

- Stormkit → App → Environment → Config → Other → **API Keys** → delete the keys that
  were pasted in chat (generate a fresh one only if you need API access later).
- Nhost console → Auth → Settings: optionally disable "Require email verification".
