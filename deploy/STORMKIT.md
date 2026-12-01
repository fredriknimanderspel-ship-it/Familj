# Deploying FamilyPlanner on Stormkit (with your own domain)

Stormkit hosts the static frontend and can **proxy the API** to Nhost Cloud, so the
browser only ever talks to *your* domain — this neatly avoids the office firewall
blocking `*.nhost.app` (the proxy runs server-side, from Stormkit's infrastructure).

```
browser ──https──▶ planner.yourdomain.com  (Stormkit, your domain, TLS ok)
                     │  /v1/*  ──proxy──▶ https://<sub>.<region>.nhost.app/v1/*  (server-side)
                     └─ static files from dist/
```

## 1. Push the code to your existing GitHub repo

The project is already a local git repo (branch `main`, secrets excluded via
`.gitignore`). Push it to your existing repo:

```bash
cd family-planner
git remote add origin https://github.com/fredriknimanderspel-ship-it/Familj.git
git push -u origin main
```

## 2. Create the app in Stormkit

1. [app.stormkit.io](https://app.stormkit.io) → **New app** → pick
   `fredriknimanderspel-ship-it/Familj` from your connected GitHub.
2. Build settings:
   - **Build command:** `npm ci && npm run build`
   - **Output directory:** `dist`
3. **Environment variables** (per environment, used at build time — Vite inlines them):

   ```env
   VITE_NHOST_BACKEND_URL=https://planner.yourdomain.com/v1
   ```

   (Replace `planner.yourdomain.com` with your real subdomain.)

## 3. Add the API proxy + SPA fallback (Redirects)

In the Stormkit UI → your environment → **Redirects**, add (or via API
`POST https://api.stormkit.io/v1/redirects` with `{"redirects": [...]}`):

```json
{
  "redirects": [
    { "from": "/v1/*", "to": "https://dbugtcbbuhghnrntct.eu-central-1.nhost.app/v1/$1", "status": 200 },
    { "from": "/*", "to": "/index.html", "status": 200 }
  ]
}
```

- The `/v1/*` rule must come **first**. It proxies auth/graphql/storage to Nhost Cloud.
- The `/*` → `/index.html` rule is the SPA fallback for client-side routes
  (`/calendar`, `/gifts`…). Keep it last; static files still win when they exist.
- Replace the `to` host with your project's `<subdomain>.<region>.nhost.app`.

## 4. Attach your domain

Stormkit UI → **Domains** → add `planner.yourdomain.com` → it shows the DNS record to
create at your registrar (CNAME to Stormkit, or A record). TLS certificate is issued
automatically.

## 5. Deploy & verify

Push to the connected branch (or trigger a deploy in the UI). Then check:

- `https://planner.yourdomain.com` → login page loads
- Sign up works (auth goes through your domain → proxy → Nhost)
- Add an event → appears; refresh on `/calendar` works (SPA fallback)
- Live sync: the app uses a websocket (`wss://…/v1/graphql`) with a **5-second polling
  fallback** — if Stormkit's proxy doesn't pass websockets, you still get updates
  within ~5 s.

## Alternative (no proxy)

If you'd rather call Nhost Cloud directly from the browser, set the build env to
`VITE_NHOST_SUBDOMAIN` + `VITE_NHOST_REGION` instead and skip the `/v1/*` redirect.
That works from networks that allow `nhost.app` (home/hotspot), but **not** from the
office network.
