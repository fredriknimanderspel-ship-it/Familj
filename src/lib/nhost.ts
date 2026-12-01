import { createNhostClient } from '@nhost/nhost-js'

// Nhost project URL configuration.
//
// This project (subdomain dbugtcbbuhghnrntct, region eu-north-1) lives on the
// legacy per-service host scheme on nhost.run:
//   auth:      https://<sub>.auth.<region>.nhost.run/v1
//   graphql:   https://<sub>.hasura.<region>.nhost.run/v1/graphql
//   storage:   https://<sub>.storage.<region>.nhost.run/v1
//   functions: https://<sub>.functions.<region>.nhost.run/v1
//   console:   https://<sub>.hasura.<region>.nhost.run/console
// (Verified: auth /v1/healthz -> 200, graphql /v1/graphql -> query_root.)
//
// Config (in .env / Stormkit build env):
//   VITE_NHOST_SUBDOMAIN + VITE_NHOST_REGION  (required for cloud, per-service)
//   VITE_NHOST_DOMAIN   (optional, default "nhost.run")
//   VITE_NHOST_BACKEND_URL (optional override: full base URL incl. /v1, e.g. a
//     self-hosted Nhost or a reverse proxy on your own domain — path-based)

const backendUrlEnv = (import.meta.env.VITE_NHOST_BACKEND_URL as string | undefined)?.replace(/\/+$/, '')
const subdomain = import.meta.env.VITE_NHOST_SUBDOMAIN as string | undefined
const region = import.meta.env.VITE_NHOST_REGION as string | undefined
const domain = (import.meta.env.VITE_NHOST_DOMAIN as string | undefined) || 'nhost.run'

if (!backendUrlEnv && (!subdomain || !region)) {
  throw new Error(
    'Missing Nhost config. Set VITE_NHOST_SUBDOMAIN + VITE_NHOST_REGION ' +
      '(Nhost Cloud) or VITE_NHOST_BACKEND_URL (self-hosted / proxy).',
  )
}

export const nhost = backendUrlEnv
  ? createNhostClient({
      authUrl: `${backendUrlEnv}/auth`,
      graphqlUrl: `${backendUrlEnv}/graphql`,
      storageUrl: `${backendUrlEnv}/storage`,
      functionsUrl: `${backendUrlEnv}/functions`,
    })
  : createNhostClient({
      authUrl: `https://${subdomain}.auth.${region}.${domain}/v1`,
      graphqlUrl: `https://${subdomain}.hasura.${region}.${domain}/v1/graphql`,
      storageUrl: `https://${subdomain}.storage.${region}.${domain}/v1`,
      functionsUrl: `https://${subdomain}.functions.${region}.${domain}/v1`,
    })
