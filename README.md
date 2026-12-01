# 🏠 FamilyPlanner

A shared web app for you and your wife: a family calendar, birthday tracker,
and Christmas gift planner — all synced live between you.

**Frontend:** React + TypeScript + Vite + Tailwind CSS
**Backend:** [Nhost](https://nhost.io) — Postgres + Hasura GraphQL + Auth + realtime.
Runs on **Nhost Cloud** (managed) or **self-hosted** (Docker, your own server/VPS).

## Features

- **Dashboard** – upcoming events, upcoming birthdays, Christmas countdown & gift progress
- **Calendar** – month view, click any day to add an event, color-coded categories
  (family / birthday / holiday / work / other); birthdays appear automatically every year
- **Birthdays** – add people with birth dates; ages and "days until" computed automatically
- **Gifts** – per-person Christmas gift lists with links, prices, status
  (idea → ordered → bought → wrapped), per-person budgets with a spending bar,
  and a days-until-Christmas countdown. Switch between years.
- **Live sync** – GraphQL subscriptions (websocket) + polling fallback, so changes
  appear instantly for both of you
- **Auth** – email/password sign in (Nhost Auth); any signed-in user shares the same
  family data (Hasura role `user`, permission filter `{}`)

## Setup

> 📖 **Deploying on Nhost (Cloud or self-hosted): see [DEPLOY.md](DEPLOY.md)** —
> step-by-step, no CLI required on Windows.

### 1. Create an Nhost project

**Cloud:** sign up at [app.nhost.io](https://app.nhost.io), create a project,
note its **subdomain** and **region** (e.g. `eu-central-1`).

**Self-hosted:** run Nhost on your own machine/server with Docker:
```bash
docker run -d --name nhost \
  -p 8080:8080 \
  -e HASURA_GRAPHQL_ADMIN_SECRET=myadminsecret \
  -e HASURA_GRAPHQL_DATABASE_URL=postgres://... \
  nhost/nhost:latest
```
(see [docs.nhost.io/platform/overview](https://docs.nhost.io/platform/overview) for the full
self-hosting guide — a Postgres database is required alongside.)

### 2. Apply the database schema + permissions

From this folder:

```bash
npx nhost login                 # auth for Nhost Cloud
npx nhost link                  # link to your project (or: npx nhost init)
npx nhost up                    # applies nhost/migrations + nhost/metadata
```

This runs [`nhost/migrations/.../up.sql`](nhost/migrations/default/20260101000000_family_planner/up.sql)
(create the 4 tables) and applies
[`nhost/metadata/.../tables.yaml`](nhost/metadata/databases/default/tables/tables.yaml)
(track tables + give role `user` full access; `user_id` is set automatically from the JWT).

No CLI? Do it in the **Nhost Console** instead: run the SQL in *SQL Editor*, then in
*Hasura → Data* track each table and add the same permissions for role `user`.

> If sign-up says your email isn't verified, either click the verification email or
> disable it in *Console → Auth → Settings → Require email verification*.

### 3. Configure the app

```bash
cd family-planner
cp .env.example .env
```

Fill in **either**:
```env
# Nhost Cloud (projects live on the nhost.app domain — the app appends it automatically)
VITE_NHOST_SUBDOMAIN=your-subdomain
VITE_NHOST_REGION=eu-central-1
```
```env
# Self-hosted
VITE_NHOST_BACKEND_URL=http://localhost:8080/v1
```

### 4. Run it

```bash
npm install
npm run dev      # http://localhost:5173
```

Create an account for yourself and one for your wife on the login page —
both see the same shared data.

### 5. (Optional) Deploy the frontend

Any static host works (Vercel / Netlify / Cloudflare Pages / your own nginx):

```bash
npm run build    # outputs dist/
```

Set the two `VITE_NHOST_*` env vars in your host's dashboard.

## Project structure

```
src/
  lib/
    nhost.ts         # Nhost client (reads .env; cloud or self-hosted)
    useLiveQuery.ts  # GraphQL subscription (ws) + HTTP polling hook
    hooks.ts         # useEvents / usePeople / useGifts (live queries)
    api.ts           # GraphQL mutations (save/delete events, people, gifts, budgets)
    types.ts         # shared types + category/status constants
    dates.ts         # calendar grid, age, next-birthday, christmas helpers
  context/AuthContext.tsx   # wraps @nhost/react auth hooks
  components/Layout.tsx, EventModal.tsx
  pages/Login.tsx, Dashboard.tsx, CalendarPage.tsx, Birthdays.tsx, Gifts.tsx
nhost/               # Nhost project: migrations + Hasura metadata (run with `nhost up`)
```

## Notes

- Access control: role `user` (Nhost's default role for signed-in users) can read/write
  everything — it's a shared family space. Tighten the filters in
  `nhost/metadata/.../tables.yaml` if you ever want per-user data.
- `user_id` on inserted rows is set from the JWT (`x-hasura-user-id`), not from the client.
- Prices default to NOK; change `currency` in the `gifts` table if needed.
- Realtime uses Hasura GraphQL subscriptions over `graphql-ws`; if websockets are blocked,
  the app still updates every 5 s via HTTP polling.
