# Launch runbook — nimander.se (FINAL, working setup)

## Architecture
- Frontend: React+Vite on **Stormkit** (appId 22869, envId 24345), domain `nimander.se`
  (Loopia DNS: A `@`/`www` → 91.98.218.209). SPA fallback redirect `/*` → `/index.html`.
- Backend: **Nhost Cloud project `dbugtcbbuhghnrntctct`, region `eu-north-1`** on the
  legacy per-service `*.nhost.run` hosts (verified live):
  - auth:      `https://dbugtcbbuhghnrntctct.auth.eu-north-1.nhost.run/v1`
  - graphql:   `https://dbugtcbbuhghnrntctct.hasura.eu-north-1.nhost.run/v1/graphql`
  - realtime:  `wss://dbugtcbbuhghnrntctct.hasura.eu-north-1.nhost.run/v1/graphql`
  - console:   `https://dbugtcbbuhghnrntctct.hasura.eu-north-1.nhost.run/console`
  - storage:   `https://dbugtcbbuhghnrntctct.storage.eu-north-1.nhost.run/v1`
  - functions: `https://dbugtcbbuhghnrntctct.functions.eu-north-1.nhost.run/v1`
  - ❌ `dbugtcbbuhghnrntct.eu-central-1.nhost.app` does NOT exist (TLS alert 40) — do not use.
- The app talks to Nhost **directly** (no proxy). CORS preflight already returns
  `Access-Control-Allow-Origin: https://nimander.se` on auth + graphql — nothing to configure.

## Stormkit build env (Production → Config → Environment variables)
```
VITE_NHOST_SUBDOMAIN=dbugtcbbuhghnrntctct
VITE_NHOST_REGION=eu-north-1
VITE_NHOST_DOMAIN=nhost.run
# do NOT set VITE_NHOST_BACKEND_URL in production (that enables proxy/self-host mode)
```
Save → Deployments → Redeploy → wait green.

## Database setup (Hasura console)
Console: `https://dbugtcbbuhghnrntctct.hasura.eu-north-1.nhost.run/console`
1. **SQL** tab → run each migration file's contents ONE AT A TIME (a single huge paste
   gets truncated → `syntax error at or near "def"`; check the editor's last line ends
   with `;`), in order:
   - `nhost/migrations/default/20260101000000_family_planner/up.sql`
   - `.../20260102000000_events_v2/up.sql`
   - `.../20260103000000_shopping/up.sql`
   - `.../20260104000000_secret/up.sql`
   - `.../20260105000000_shopping_pinned/up.sql`
   - `.../20260106000000_people_responsible/up.sql`
   - `.../20260107000000_todos/up.sql`
   - `.../20260108000000_gifts_buyer/up.sql`
   - `.../20260109000000_recipes/up.sql`
   - `.../20260110000000_push_subscriptions/up.sql`
   - `.../20260111000000_event_reminder/up.sql`
2. **DATA** → `public` → **Track all** (6 tables).
3. Each table → **Permissions** → role **`user` (lowercase! Hasura roles are
   case-sensitive; Nhost JWT role is `user`)** — all four toggles ON:
   - Select: filter `{}`, columns all
   - Insert: check `{}`, columns all, preset `user_id` = `X-Hasura-User-Id`
   - Update: columns all, filter `{}`
   - Delete: filter `{}`
   - ⚠️ `secret_items`: Select/Update/Delete custom filter
     `{"user_id": {"_eq": "x-hasura-user-id"}}` (private per user). Insert same as others.
4. **GRAPHQL** tab verify:
   `{ events { id } people { id } gifts { id } gift_budgets { id } shopping_items { id } secret_items { id } }`
   → all empty arrays.

## Known gotchas (fixed in code)
- `@nhost/graphql-js@3` object-form `request({document, variables})` **drops variables
  on the wire** — always use positional `request(doc, variables)` (see `src/lib/api.ts`).
- Native `<input type="date">` is locale-dependent — the app uses explicit `YYYYMMDD`
  inputs (`src/components/DateInput.tsx`).
- Nhost auth SDK **rejects** promises on error — `AuthContext.signIn/signUp` catch and
  normalize them.
- Sign-in clears any stale session first, so "already signed in" can't occur.

## Optional cleanup
- Stormkit: delete the API keys pasted in chat (Environment → Config → Other → API Keys).
- Stormkit Redirects: the `/v1/*` → nhost.app rule is stale (unused); safe to remove.
- `www.nimander.se` in Stormkit shows "not yet verified" — either finish TXT verification
  or remove it and redirect www → nimander.se at Loopia.
- Nhost Auth → Settings → "Require Verified Emails" OFF (optional; avoids email dependency).

## Verify
Ctrl+F5 https://nimander.se → sign in → add birthday (YYYYMMDD), shopping item, event;
open a second browser as the other user → changes sync within ~5 s.
