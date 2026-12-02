// Nhost serverless function: send a web push notification to all stored
// push subscriptions (optionally skipping one user, e.g. the actor).
//
// Required env (set in Nhost console → project → Functions/Secrets):
//   VAPID_PUBLIC_KEY   - the public key embedded in src/lib/push.ts
//   VAPID_PRIVATE_KEY  - the matching private key (never shipped to clients)
//   HASURA_GRAPHQL_ADMIN_SECRET - to read push_subscriptions as admin
import webpush from 'web-push'

const SUBDOMAIN = process.env.NHOST_SUBDOMAIN ?? 'dbugtcbbuhghnrntctct'
const REGION = process.env.NHOST_REGION ?? 'eu-north-1'
const GRAPHQL_URL =
  process.env.NHOST_GRAPHQL_URL ?? `https://${SUBDOMAIN}.hasura.${REGION}.nhost.run/v1/graphql`
const ADMIN_SECRET = process.env.HASURA_GRAPHQL_ADMIN_SECRET ?? process.env.NHOST_ADMIN_SECRET ?? ''

export default async function handler(req: any, res: any) {
  try {
    const { title, body, url, tag, excludeUserId } = req.body ?? {}
    if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
      return res.status(500).json({ ok: false, error: 'VAPID keys not configured on the function' })
    }
    webpush.setVapidDetails(
      'mailto:fredrik@nimander.se',
      process.env.VAPID_PUBLIC_KEY,
      process.env.VAPID_PRIVATE_KEY,
    )

    const q = await fetch(GRAPHQL_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-hasura-admin-secret': ADMIN_SECRET },
      body: JSON.stringify({
        query: '{ push_subscriptions { id endpoint p256dh auth user_id } }',
      }),
    })
    const json = (await q.json()) as any
    const subs: { endpoint: string; p256dh: string; auth: string; user_id: string | null }[] =
      json?.data?.push_subscriptions ?? []

    const payload = JSON.stringify({
      title: title || 'Nimander Family Planner',
      body: body || '',
      url: url || '/',
      tag: tag || 'nimander',
    })

    const targets = subs.filter((s) => !excludeUserId || s.user_id !== excludeUserId)
    const results = await Promise.allSettled(
      targets.map((s) =>
        webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload),
      ),
    )
    const sent = results.filter((r) => r.status === 'fulfilled').length
    // prune gone subscriptions (410/404)
    for (let i = 0; i < results.length; i++) {
      const r = results[i]
      if (r.status === 'rejected') {
        const err = r.reason as { statusCode?: number }
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          await fetch(GRAPHQL_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-hasura-admin-secret': ADMIN_SECRET },
            body: JSON.stringify({
              query: 'mutation($endpoint: String!) { delete_push_subscriptions(where: { endpoint: { _eq: $endpoint } }) { affected_rows } }',
              variables: { endpoint: targets[i].endpoint },
            }),
          }).catch(() => null)
        }
      }
    }
    return res.status(200).json({ ok: true, sent, total: targets.length })
  } catch (e) {
    return res.status(500).json({ ok: false, error: String(e) })
  }
}
