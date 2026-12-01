# Deploying FamilyPlanner on Stormkit — nimander.se

Stormkit hosts the static frontend on **https://nimander.se** and proxies `/v1/*` to
Nhost Cloud, so the browser only talks to your own domain (the office firewall that
blocks `*.nhost.app` is not involved — the proxy runs server-side from Stormkit).

```
browser ──https──▶ https://nimander.se            (Stormkit, your domain)
                     │  /v1/* ──proxy──▶ https://dbugtcbbuhghnrntct.eu-central-1.nhost.app/v1/*
                     └─ static files from dist/
```

## 1. Push the code to GitHub ✅ (done)

Repo: `fredriknimanderspel-ship-it/Familj`, branch `main`.

```bash
cd family-planner
git remote add origin https://github.com/fredriknimanderspel-ship-it/Familj.git
git push -u origin main
```

## 2. Create the app in Stormkit

1. [app.stormkit.io](https://app.stormkit.io) → **New app** →
   `fredriknimanderspel-ship-it/Familj`.
2. Build settings:
   - **Build command:** `npm ci && npm run build`
   - **Output directory:** `dist`
3. **Environment variables** (per environment; used at build time, Vite inlines them):

   ```env
   VITE_NHOST_BACKEND_URL=https://nimander.se/v1
   ```

## 3. Redirects — UI: App → Environments → Production → Config → **Redirects** section

Add these two rules **in this order** (there's also a "Redirects Playground" there to test):

| from | to | status |
|---|---|---|
| `/v1/*` | `https://dbugtcbbuhghnrntct.eu-central-1.nhost.app/v1/$1` | 200 |
| `/*` | `/index.html` | 200 |

- `/v1/*` first: proxies auth/graphql/storage to Nhost Cloud (status 200 = proxy).
- `/*` → `/index.html`: SPA fallback so `/calendar`, `/gifts`… survive a refresh.

**API alternative** (if the UI section isn't visible): generate an environment API key
at App → Environment → Config → Other → **API Keys**, then:

```bash
curl -X POST "https://api.stormkit.io/v1/redirects?appId=<APP_ID>&envId=<ENV_ID>" -H "Authorization: <ENV_API_KEY>" -H "Content-Type: application/json" -d "{\"redirects\":[{\"from\":\"/v1/*\",\"to\":\"https://dbugtcbbuhghnrntct.eu-central-1.nhost.app/v1/$1\",\"status\":200},{\"from\":\"/*\",\"to\":\"/index.html\",\"status\":200}]}"
```

Verify with `GET /v1/redirects?appId=...&envId=...` — it should list both rules.

## 4. Attach nimander.se

Stormkit UI → **Domains** → add `nimander.se` (and `www.nimander.se` if you want it).
Stormkit shows the exact DNS records to create at your registrar/DNS provider for the
`.se` domain (ALIAS/CNAME, or A records for the apex — follow what Stormkit displays).
TLS certificate is issued automatically.

## 5. Deploy & verify

Push/trigger a deploy, then check:

- `https://nimander.se` → login page loads
- Sign up works (auth goes nimander.se → proxy → Nhost)
- Add an event → it appears; refresh on `/calendar` works (SPA fallback)
- Live sync uses `wss://nimander.se/v1/graphql`; if the proxy doesn't pass websockets,
  the app automatically falls back to 5-second polling.

## Alternative (no proxy)

Set build env `VITE_NHOST_SUBDOMAIN=dbugtcbbuhghnrntct` +
`VITE_NHOST_REGION=eu-central-1` instead and skip the `/v1/*` redirect — the browser
then calls `nhost.app` directly. Works from networks that allow `nhost.app`
(home/hotspot), **not** from the office network.
