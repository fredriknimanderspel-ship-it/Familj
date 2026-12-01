import { createNhostClient } from '@nhost/nhost-js'

// Nhost Cloud project URLs. Two ways to configure (in .env / build env):
//
//   A) VITE_NHOST_BACKEND_URL — full base URL including /v1, e.g. the Stormkit
//      proxy on your own domain:  https://nimander.se/v1
//      (this is what the production build on Stormkit uses)
//
//   B) Nhost Cloud project: VITE_NHOST_SUBDOMAIN + VITE_NHOST_REGION, and
//      optionally VITE_NHOST_DOMAIN (default "nhost.app" — nhost.run is dead).
//      URLs are path-based on a single host: https://<sub>.<region>.<domain>/v1/...
//
// NOTE: @nhost/nhost-js@3 still hardcodes `nhost.run` internally for the
// subdomain+region form, so we always pass explicit service URLs.

const backendUrlEnv = (import.meta.env.VITE_NHOST_BACKEND_URL as string | undefined)?.replace(/\/+$/, '')
const subdomain = import.meta.env.VITE_NHOST_SUBDOMAIN as string | undefined
const region = import.meta.env.VITE_NHOST_REGION as string | undefined
const domain = (import.meta.env.VITE_NHOST_DOMAIN as string | undefined) || 'nhost.app'

let base = backendUrlEnv
if (!base) {
  if (!subdomain || !region) {
    throw new Error(
      'Missing Nhost config. Set VITE_NHOST_BACKEND_URL (e.g. https://nimander.se/v1) ' +
        'or VITE_NHOST_SUBDOMAIN + VITE_NHOST_REGION (Nhost Cloud).',
    )
  }
  base = `https://${subdomain}.${region}.${domain}/v1`
}

export const nhost = createNhostClient({
  authUrl: `${base}/auth`,
  graphqlUrl: `${base}/graphql`,
  storageUrl: `${base}/storage`,
  functionsUrl: `${base}/functions`,
})
