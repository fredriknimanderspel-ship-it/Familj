import { createNhostClient } from '@nhost/nhost-js'

// Nhost Cloud moved its domain from nhost.run to nhost.app.
// We build the service URLs explicitly because @nhost/nhost-js@3 still
// hardcodes `nhost.run` for the subdomain+region form.
//
// Config (in .env):
//   Cloud:      VITE_NHOST_SUBDOMAIN + VITE_NHOST_REGION
//               (optionally VITE_NHOST_DOMAIN, default "nhost.app")
//   Self-hosted: VITE_NHOST_BACKEND_URL=https://nhost.example.com/v1

const backendUrlEnv = (import.meta.env.VITE_NHOST_BACKEND_URL as string | undefined)?.replace(/\/+$/, '')
const subdomain = import.meta.env.VITE_NHOST_SUBDOMAIN as string | undefined
const region = import.meta.env.VITE_NHOST_REGION as string | undefined
const domain = (import.meta.env.VITE_NHOST_DOMAIN as string | undefined) || 'nhost.app'

let base = backendUrlEnv
if (!base) {
  if (!subdomain || !region) {
    throw new Error(
      'Missing Nhost config. Copy .env.example to .env and set either ' +
        'VITE_NHOST_SUBDOMAIN + VITE_NHOST_REGION (Nhost Cloud) or ' +
        'VITE_NHOST_BACKEND_URL (self-hosted).',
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
