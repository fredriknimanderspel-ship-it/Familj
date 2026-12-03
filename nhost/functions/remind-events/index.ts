// Cron function (hourly): send web-push reminders for events whose reminder
// time has arrived. Reminder time = occurrence start minus reminder_days_before
// days (0 = same day, at event time). Each occurrence fires once (tracked in
// reminder_sent_dates on the event row).
//
// Trigger: Hasura cron trigger "event-reminders", schedule "0 * * * *",
// webhook = https://<subdomain>.functions.<region>.nhost.run/remind-events
import webpush from 'web-push'

const SUBDOMAIN = process.env.NHOST_SUBDOMAIN ?? 'dbugtcbbuhghnrntctct'
const REGION = process.env.NHOST_REGION ?? 'eu-north-1'
const GRAPHQL_URL =
  process.env.NHOST_GRAPHQL_URL ?? `https://${SUBDOMAIN}.hasura.${REGION}.nhost.run/v1/graphql`
const ADMIN_SECRET = process.env.HASURA_GRAPHQL_ADMIN_SECRET ?? process.env.NHOST_ADMIN_SECRET ?? ''

const DAY_MS = 86400000
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY_MS)
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const fmtDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

interface Rule {
  freq: 'daily' | 'weekly' | 'monthly' | 'yearly'
  interval: number
  byweekday?: number[]
  ends: 'never' | 'count' | 'until'
  count?: number
  until?: string
}

interface EventRow {
  id: string
  title: string
  start: string
  end: string | null
  all_day: boolean
  recurrence: string | null
  parent_id: string | null
  occurrence_date: string | null
  reminder_enabled: boolean
  reminder_days_before: number
  reminder_sent_dates: string[]
}

/** Expand a recurrence rule into occurrence start dates within [from, to]. */
function expand(startIso: string, allDay: boolean, rawRule: string | null, from: Date, to: Date): Date[] {
  const start = new Date(startIso)
  if (!rawRule) return [start]
  let rule: Rule
  try {
    rule = JSON.parse(rawRule)
  } catch {
    return [start]
  }
  const out: Date[] = []
  let cursor = start
  let n = 0
  const toDay = startOfDay(to)
  while (out.length < 500) {
    const d = startOfDay(cursor)
    if (d > toDay) break
    if (d >= startOfDay(from)) out.push(allDay ? startOfDay(cursor) : new Date(cursor.getTime()))
    n++
    if (rule.ends === 'count' && n >= (rule.count ?? 1)) break
    if (rule.ends === 'until' && rule.until && d > new Date(rule.until + 'T23:59:59')) break
    switch (rule.freq) {
      case 'daily':
        cursor = addDays(cursor, rule.interval)
        break
      case 'weekly': {
        const days = rule.byweekday?.length ? [...rule.byweekday].sort((a, b) => a - b) : [cursor.getDay()]
        let next: Date | null = null
        for (let add = 1; add <= 7 * rule.interval + 7; add++) {
          const cand = addDays(cursor, add)
          const weeksBetween = Math.floor((startOfDay(cand).getTime() - startOfDay(start).getTime()) / (7 * DAY_MS))
          if (days.includes(cand.getDay()) && weeksBetween % rule.interval === 0) {
            next = cand
            break
          }
        }
        cursor = next ?? addDays(cursor, 7 * rule.interval)
        break
      }
      case 'monthly':
        cursor = new Date(cursor.getFullYear(), cursor.getMonth() + rule.interval, cursor.getDate(), cursor.getHours(), cursor.getMinutes())
        break
      case 'yearly':
        cursor = new Date(cursor.getFullYear() + rule.interval, cursor.getMonth(), cursor.getDate(), cursor.getHours(), cursor.getMinutes())
        break
    }
    if (cursor.getTime() === start.getTime()) break
    if (startOfDay(cursor) > addDays(toDay, 366)) break
  }
  return out
}

async function gql(query: string, variables?: Record<string, unknown>) {
  const r = await fetch(GRAPHQL_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-hasura-admin-secret': ADMIN_SECRET },
    body: JSON.stringify({ query, variables }),
  })
  return r.json() as Promise<any>
}

export default async function handler(_req: any, res: any) {
  try {
    if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
      return res.status(500).json({ ok: false, error: 'VAPID keys not configured' })
    }
    webpush.setVapidDetails('mailto:fredrik@nimander.se', process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY)

    const now = new Date()
    const from = addDays(now, -8) // expand far enough back for up to 7-days-before reminders
    const to = addDays(now, 1)

    const evRes = await gql(
      `query {
        events(where: { reminder_enabled: { _eq: true } }) {
          id title start end all_day recurrence parent_id occurrence_date
          reminder_enabled reminder_days_before reminder_sent_dates
        }
        push_subscriptions { endpoint p256dh auth }
      }`,
    )
    const events: EventRow[] = evRes?.data?.events ?? []
    const subs: { endpoint: string; p256dh: string; auth: string }[] = evRes?.data?.push_subscriptions ?? []

    // skip dates that are overridden by single-occurrence rows
    const overridden = new Map<string, Set<string>>()
    for (const e of events) {
      if (e.parent_id && e.occurrence_date) {
        const s = overridden.get(e.parent_id) ?? new Set<string>()
        s.add(e.occurrence_date)
        overridden.set(e.parent_id, s)
      }
    }

    const due: { event: EventRow; occ: Date }[] = []
    for (const e of events) {
      if (!e.reminder_enabled) continue
      const days = Math.min(7, Math.max(0, e.reminder_days_before || 0))
      const occs = expand(e.start, e.all_day, e.parent_id ? null : e.recurrence, from, to)
      for (const occ of occs) {
        const key = fmtDate(occ)
        if (e.parent_id ? false : (overridden.get(e.id)?.has(key) ?? false)) continue
        if ((e.reminder_sent_dates ?? []).includes(key)) continue
        const reminderTime = addDays(occ, -days)
        // fire if reminder time has arrived (within the last 3h window) and the event isn't long past
        if (reminderTime.getTime() <= now.getTime() && reminderTime.getTime() >= now.getTime() - 3 * 3600_000 && occ.getTime() > now.getTime() - 3 * 3600_000) {
          due.push({ event: e, occ })
        }
      }
    }

    const sentDatesByEvent = new Map<string, string[]>()
    let sent = 0
    for (const { event, occ } of due) {
      const when = addDays(occ, -Math.min(7, Math.max(0, event.reminder_days_before || 0)))
      const sameDay = (event.reminder_days_before || 0) === 0
      const title = sameDay ? `⏰ Today: ${event.title}` : `🔔 Reminder: ${event.title}`
      const body = sameDay
        ? `Today at ${occ.toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' })}`
        : `${occ.toLocaleDateString('sv-SE', { weekday: 'short', day: 'numeric', month: 'short' })} at ${occ.toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' })}`
      const payload = JSON.stringify({ title, body, url: '/calendar', tag: `reminder-${event.id}-${fmtDate(occ)}` })
      for (const s of subs) {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload)
          sent++
        } catch {
          /* dead subscriptions are pruned by send-push */
        }
      }
      const list = sentDatesByEvent.get(event.id) ?? []
      list.push(fmtDate(occ))
      sentDatesByEvent.set(event.id, list)
      void when
    }

    for (const [id, dates] of sentDatesByEvent) {
      await gql(
        `mutation($id: uuid!, $dates: [String!]!) {
          update_events_by_pk(pk_columns: { id: $id }, _set: { reminder_sent_dates: $dates }) { id }
        }`,
        { id, dates },
      )
    }

    return res.status(200).json({ ok: true, due: due.length, pushesSent: sent, subscriptions: subs.length })
  } catch (e) {
    return res.status(500).json({ ok: false, error: String(e) })
  }
}
