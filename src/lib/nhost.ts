import { createNhostClient } from '@nhost/nhost-js'

const subdomain = import.meta.env.VITE_NHOST_SUBDOMAIN
const region = import.meta.env.VITE_NHOST_REGION
const domain = import.meta.env.VITE_NHOST_DOMAIN || 'nhost.run'

if (!subdomain || !region) {
  throw new Error('Missing Nhost configuration')
}

export const nhost = createNhostClient({
  authUrl: `https://${subdomain}.auth.${region}.${domain}/v1`,
  graphqlUrl: `https://${subdomain}.graphql.${region}.${domain}/v1`,
  storageUrl: `https://${subdomain}.storage.${region}.${domain}/v1`,
  functionsUrl: `https://${subdomain}.functions.${region}.${domain}/v1`,
})
