# Deploying FamilyPlanner on Nhost

Nhost is the **backend** (Postgres + Hasura GraphQL + Auth). The React frontend is a
static bundle — run it locally, host it on Vercel/Netlify/etc., or serve `dist/` from
your own server.

> The Nhost CLI has no native Windows binary (macOS/Linux only — on Windows use WSL2).
> On Windows, do everything below in the **Nhost Console** (browser) instead — no CLI.

---

## Option A — Nhost Cloud (managed, easiest)

### 1. Create the project

1. Go to [app.nhost.io](https://app.nhost.io) → sign up → **New project**
   (e.g. name `family-planner`, region `eu-central-1` for Europe).
2. Wait until status is **Running**, then open the **Overview** tab and copy:
   - **Subdomain** (e.g. `abcdefgh`)
   - **Region** (e.g. `eu-central-1`)

   Your backend base URL is `https://<subdomain>.<region>.nhost.app/v1`
   (Nhost Cloud moved from `nhost.run` to `nhost.app` — use `.nhost.app`).

### 2. Create the tables (SQL)

1. In the Nhost Console, open the **Hasura console** (sidebar → Hasura, or directly
   `https://<subdomain>.<region>.nhost.app/console`).
2. Go to the **SQL** tab → paste the whole contents of
   [`nhost/migrations/default/20260101000000_family_planner/up.sql`](nhost/migrations/default/20260101000000_family_planner/up.sql)
   → **Run**.

### 3. Track the tables + set permissions (role `user`)

In the Hasura console **DATA** tab, `public` schema:

1. Click **Track all** (tracks `events`, `people`, `gifts`, `gift_budgets`).
2. For **each of the 4 tables** → **Permissions** tab → role `user`:
   - **Select**: enable → row filter *Without any checks* (`{}`) → all columns
     (optionally enable aggregations).
   - **Insert**: enable → check *Without any checks* → all columns →
     **Column presets**: `user_id` = `X-Hasura-User-Id`.
   - **Update**: enable → all columns → row filter *Without any checks*.
   - **Delete**: enable → row filter *Without any checks*.

   (This is exactly what `nhost/metadata/databases/default/tables/tables.yaml`
   encodes, for the CLI route.)

That's it — Hasura subscriptions (live sync) work automatically once the tables are
tracked with select permission, and Nhost Cloud wires the JWT between Auth and Hasura
automatically.

### 4. Point the app at your project

```bash
cd family-planner
cp .env.example .env
```

```env
VITE_NHOST_SUBDOMAIN=<subdomain>
VITE_NHOST_REGION=<region>
# VITE_NHOST_DOMAIN=nhost.app   # default; only needed if your console shows another domain
```

```bash
npm install
npm run dev        # http://localhost:5173
```

### 5. Create your accounts

Open the app → **Sign up** with your email and your wife's email.
(If sign-in ever says "email not verified": either click the verification email, or
disable it in Console → **Auth → Settings → Require email verification**.)

### 6. Host the frontend (Nhost doesn't host static sites)

See **[deploy/README.md](deploy/README.md)** — putting the app on **your own domain**
(DNS + nginx + Let's Encrypt + `deploy/deploy.sh`), or a one-click static host.

- **Vercel** (easiest): `npx vercel` from this folder, add the two `VITE_NHOST_*`
  vars in Project → Settings → Environment Variables, deploy.
- **Netlify / Cloudflare Pages**: same — build command `npm run build`,
  publish dir `dist`, add the two env vars.
- **Your own server**: `npm run build`, serve `dist/` with nginx/Caddy.

---

## Option B — Self-hosted Nhost (your own server/VPS, Docker)

1. On the server:
   ```bash
   git clone --depth 1 https://github.com/nhost/nhost.git && cd nhost
   docker compose up -d        # Postgres + Hasura + Auth + Storage + Functions + gateway
   ```
   Backend base URL: `http://<server-ip>:8080/v1` (put a reverse proxy with HTTPS in
   front for production). Admin secret: `HASURA_GRAPHQL_ADMIN_SECRET` in the compose
   file (default `nhost-admin-secret`).
2. Apply the schema: open `http://<server-ip>:8080/console` (Hasura console) → SQL tab
   → run `nhost/migrations/default/20260101000000_family_planner/up.sql` → DATA tab →
   track all → set the same `user` permissions as in Option A step 3.
   (The compose file shares the JWT secret between Auth and Hasura for you.)
3. In `.env`:
   ```env
   VITE_NHOST_BACKEND_URL=https://nhost.your-domain.com/v1
   ```
4. Build + serve the frontend from the same server (nginx serving `dist/`).

---

## Option C — Nhost CLI (macOS / Linux / WSL2 only)

```bash
npx @nhost/cli login
cd family-planner
npx @nhost/cli up     # applies nhost/migrations + nhost/metadata to the linked project
```

(`nhost init --remote <subdomain> <region>` first if the folder isn't linked yet.)

---

## Verify it works

1. `npm run dev` → sign up two accounts → sign in with both in two browsers.
2. Add an event in one browser — it should appear in the other within a second
   (websocket subscription) or at most ~5 s (polling fallback).
3. Add a person on **Birthdays** — their birthday should show up on the **Calendar**.
