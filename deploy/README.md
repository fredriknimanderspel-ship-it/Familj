# Putting the frontend on your own domain

The frontend is a static bundle (`npm run build` → `dist/`). To serve it on your own
domain you need: **a DNS record**, **a server** (a VPS, or your own machine with ports
80/443 forwarded), **nginx**, and **a TLS certificate**.

## 1. DNS

At your domain registrar, add an A record:

```
planner.yourdomain.com   A   <your server's public IP>
```

(If you use Cloudflare for DNS, keep it grey-cloud/DNS-only — or orange-cloud is fine too.)

## 2. Server setup (one-time, on the server)

```bash
sudo apt update && sudo apt install -y nginx certbot python3-certbot-nginx
sudo mkdir -p /var/www/family-planner
sudo cp deploy/nginx-family-planner.conf /etc/nginx/sites-available/family-planner
# edit the file: set server_name to planner.yourdomain.com
sudo ln -s /etc/nginx/sites-available/family-planner /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d planner.yourdomain.com   # gets the HTTPS cert, edits nginx for you
```

## 3. Decide where the backend lives, and build with the right .env

**Important:** the `VITE_*` values are baked into the JS bundle at build time.

- Backend stays on **Nhost Cloud**: `.env` keeps
  `VITE_NHOST_SUBDOMAIN` + `VITE_NHOST_REGION` (app calls `https://<sub>.<region>.nhost.app/v1`).
- Backend **self-hosted on the same server**: uncomment the `/v1/` proxy block in the
  nginx config, run Nhost via Docker on port 8080 (see DEPLOY.md → Option B), and set
  `VITE_NHOST_BACKEND_URL=https://planner.yourdomain.com/v1`
  — this keeps ALL traffic on your own domain.

## 4. Deploy the frontend

On your PC (Git Bash):

```bash
cd family-planner
export DEPLOY_HOST=you@<server-ip>
export DEPLOY_PATH=/var/www/family-planner
bash deploy/deploy.sh        # npm ci && npm run build && scp dist/
```

or upload `dist/` manually to `/var/www/family-planner`.

## 5. Verify

- `https://planner.yourdomain.com` loads the login page
- Sign up → create an event → it appears (backend reachable)
- Refresh on `/calendar` still works (SPA fallback)

## Notes

- Any future change: just re-run `deploy/deploy.sh` (it rebuilds and re-uploads).
- If the app is only for your family, you can also restrict access in nginx
  (basic auth or allow only your IPs) — ask and I'll add the snippet.
- No server of your own? Alternative: host `dist/` on Cloudflare Pages / Netlify /
  Vercel and point `planner.yourdomain.com` at them via CNAME — same result, zero
  server maintenance (but the backend would still be Nhost Cloud → nhost.app).
