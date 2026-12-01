# Fallback: self-host Nhost (if Nhost Cloud's nhost.app stays broken)

Everything on Stormkit/your domain is already correct — you only repoint the `/v1/*`
proxy rule at your own Nhost server.

## 1. Run Nhost on a server/PC (Docker)

```bash
# on the machine that will run the backend (needs Docker Desktop or WSL2+docker)
git clone --depth 1 https://github.com/nhost/nhost.git
cd nhost
docker compose up -d
```

Backend base URL: `http://<machine-ip>:8080/v1` (put a reverse proxy with HTTPS in front
for internet access; for family-only use on your home network, the LAN IP is enough).
Admin secret: `HASURA_GRAPHQL_ADMIN_SECRET` in the compose file (default `nhost-admin-secret`).

## 2. Apply the schema

Open `http://<machine-ip>:8080/console` (Hasura console, log in with the admin secret) →
SQL tab → run `nhost/migrations/default/20260101000000_family_planner/up.sql` →
DATA → track all → set the `user` permissions exactly as in
`nhost/metadata/databases/default/tables/tables.yaml` (select/insert/update/delete,
filter `{}`, insert preset `user_id = X-Hasura-User-Id`).

## 3. Repoint the Stormkit proxy

In the Stormkit redirects, change the first rule's `to`:

```json
{ "from": "/v1/*", "to": "https://nhost.nimander.se/v1/$1", "status": 200 }
```

where `nhost.nimander.se` is a DNS A record at Loopia pointing to your server's public IP
(and your server reverse-proxies 443 → 8080 with a Let's Encrypt cert, e.g. Caddy:
`nhost.nimander.se { reverse_proxy localhost:8080 }` — Caddy does TLS automatically).

No rebuild needed: the app calls `https://nimander.se/v1/...`, Stormkit proxies to your
server. (If you'd rather skip Stormkit for the API, rebuild with
`VITE_NHOST_BACKEND_URL=https://nhost.nimander.se/v1` and point that DNS record directly.)

## 4. Verify

```cmd
curl -s -X POST https://nimander.se/v1/graphql -H "content-type: application/json" -d "{\"query\":\"{ __typename }\"}"
```
