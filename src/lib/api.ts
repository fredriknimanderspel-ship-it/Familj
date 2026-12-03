import { nhost } from './nhost'
import { errText } from './util'
import type { EventCategory, GiftStatus, RecipeType, SecretItem } from './types'
import type { Holiday } from './swedishHolidays'

export interface EventInput {
  title: string
  description: string
  start: string
  end: string | null
  all_day: boolean
  category: EventCategory
  gift: boolean
  member_ids: string[]
  responsible: string | null
  recurrence: string | null
  parent_id: string | null
  occurrence_date: string | null
  reminder_enabled: boolean
  reminder_days_before: number
}

export interface PersonInput {
  name: string
  birth_date: string
  relation: string
  notes: string
  responsible: boolean
}

export interface GiftInput {
  title: string
  link: string
  price: number
  notes: string
  buyer: string
}

export interface SecretInput {
  title: string
  link: string
  price: number
  notes: string
}

async function mutate<T = unknown>(doc: string, variables?: Record<string, unknown>): Promise<T> {
  // NOTE: must use the POSITIONAL form request(doc, variables).
  // The object form request({ document, variables }) in @nhost/graphql-js@3
  // silently drops `variables` from the HTTP body (verified on the wire),
  // which makes Hasura fail with "expecting a value for non-nullable variable".
  const res = await nhost.graphql.request<T>(doc, variables ?? {})
  if (res.error) {
    throw new Error(errText(res.error))
  }
  return res.data
}

// user_id is set automatically from the JWT (x-hasura-user-id) via Hasura
// insert permissions — see nhost/metadata.

export const saveEvent = (id: string | null, d: EventInput) =>
  id
    ? mutate(
        `mutation UpdateEvent($id: uuid!, $set: events_set_input!) {
          update_events_by_pk(pk_columns: { id: $id }, _set: $set) { id }
        }`,
        { id, set: d },
      )
    : mutate(
        `mutation InsertEvent($object: events_insert_input!) {
          insert_events_one(object: $object) { id }
        }`,
        { object: d },
      )

export const deleteEvent = (id: string) =>
  mutate(`mutation DeleteEvent($id: uuid!) { delete_events_by_pk(id: $id) { id } }`, { id })

/** Sunday before a given ISO date (for gift reminders). */
export function sundayBefore(isoDate: string): string {
  const d = new Date(isoDate)
  const day = d.getDay() // 0=Sun
  const diff = day === 0 ? 7 : day // if event is on Sunday, reminder the Sunday before (7 days back)
  const sunday = new Date(d)
  sunday.setDate(d.getDate() - diff)
  sunday.setHours(10, 0, 0, 0)
  return sunday.toISOString()
}

/** Insert a gift-reminder event on the Sunday before the given event. */
export const addGiftReminder = (eventTitle: string, eventStartIso: string) =>
  mutate(
    `mutation InsertEvent($object: events_insert_input!) {
      insert_events_one(object: $object) { id }
    }`,
    {
      object: {
        title: `🎁 Gift reminder: ${eventTitle}`,
        description: `Buy a gift for “${eventTitle}” — it's this Sunday before the event.`,
        start: sundayBefore(eventStartIso),
        end: null,
        all_day: false,
        category: 'holiday',
        gift: false,
        member_ids: [],
        responsible: null,
        recurrence: null,
        parent_id: null,
        occurrence_date: null,
      },
    },
  )

/** Insert Swedish holidays as all-day events, skipping ones already on the calendar. */
export const addHolidaysToCalendar = (holidays: Holiday[], existing: { title: string; start: string }[]) => {
  const existingKeys = new Set(existing.map((e) => `${e.title}|${e.start.slice(0, 10)}`))
  const toInsert = holidays.filter((h) => !existingKeys.has(`🇸🇪 ${h.name}|${h.date}`))
  return Promise.all(
    toInsert.map((h) =>
      mutate(
        `mutation InsertEvent($object: events_insert_input!) {
          insert_events_one(object: $object) { id }
        }`,
        {
          object: {
            title: `🇸🇪 ${h.name}${h.redDay ? ' (röd dag)' : ''}`,
            description: h.redDay ? 'Röd dag — ledig i Sverige.' : 'Svensk högtidsdag/firande.',
            start: `${h.date}T00:00:00.000Z`,
            end: null,
            all_day: true,
            category: 'holiday',
            gift: false,
            member_ids: [],
            responsible: null,
            recurrence: null,
            parent_id: null,
            occurrence_date: null,
          },
        },
      ),
    ),
  )
}

/** Create an override for a single occurrence of a recurring event. */
export const createOccurrenceOverride = (
  parentId: string,
  occurrenceDate: string,
  d: EventInput,
) =>
  mutate(
    `mutation InsertEvent($object: events_insert_input!) {
      insert_events_one(object: $object) { id }
    }`,
    {
      object: {
        ...d,
        parent_id: parentId,
        occurrence_date: occurrenceDate,
        recurrence: null, // overrides are one-off
        gift: false,
      },
    },
  )

export const savePerson = (id: string | null, d: PersonInput) =>
  id
    ? mutate(
        `mutation UpdatePerson($id: uuid!, $set: people_set_input!) {
          update_people_by_pk(pk_columns: { id: $id }, _set: $set) { id }
        }`,
        { id, set: d },
      )
    : mutate(
        `mutation InsertPerson($object: people_insert_input!) {
          insert_people_one(object: $object) { id }
        }`,
        { object: d },
      )

export const deletePerson = (id: string) =>
  mutate(`mutation DeletePerson($id: uuid!) { delete_people_by_pk(id: $id) { id } }`, { id })

export const addGift = (personId: string | null, year: number, d: GiftInput) =>
  mutate(
    `mutation InsertGift($object: gifts_insert_input!) {
      insert_gifts_one(object: $object) { id }
    }`,
    {
      object: {
        person_id: personId,
        year,
        title: d.title,
        link: d.link,
        price: d.price,
        notes: d.notes,
        buyer: d.buyer,
        status: 'idea',
        currency: 'SEK',
      },
    },
  )

export const updateGiftStatus = (id: string, status: GiftStatus) =>
  mutate(
    `mutation UpdateGiftStatus($id: uuid!, $status: String!) {
      update_gifts_by_pk(pk_columns: { id: $id }, _set: { status: $status }) { id }
    }`,
    { id, status },
  )

export const updateGiftBuyer = (id: string, buyer: string) =>
  mutate(
    `mutation UpdateGiftBuyer($id: uuid!, $buyer: String!) {
      update_gifts_by_pk(pk_columns: { id: $id }, _set: { buyer: $buyer }) { id }
    }`,
    { id, buyer },
  )

export const deleteGift = (id: string) =>
  mutate(`mutation DeleteGift($id: uuid!) { delete_gifts_by_pk(id: $id) { id } }`, { id })

// ── Shopping list ────────────────────────────────────────────────

export const addShoppingItem = (item: string, amount: string) =>
  mutate(
    `mutation InsertShoppingItem($object: shopping_items_insert_input!) {
      insert_shopping_items_one(object: $object) { id }
    }`,
    { object: { item, amount, bought: false } },
  )

export const toggleShoppingItem = (id: string, bought: boolean) =>
  mutate(
    `mutation UpdateShoppingItem($id: uuid!, $bought: Boolean!) {
      update_shopping_items_by_pk(pk_columns: { id: $id }, _set: { bought: $bought }) { id }
    }`,
    { id, bought },
  )

export const toggleShoppingPin = (id: string, pinned: boolean) =>
  mutate(
    `mutation PinShoppingItem($id: uuid!, $pinned: Boolean!) {
      update_shopping_items_by_pk(pk_columns: { id: $id }, _set: { pinned: $pinned }) { id }
    }`,
    { id, pinned },
  )

export const deleteShoppingItem = (id: string) =>
  mutate(`mutation DeleteShoppingItem($id: uuid!) { delete_shopping_items_by_pk(id: $id) { id } }`, { id })

export const clearBoughtShoppingItems = (ids: string[]) =>
  mutate(
    `mutation DeleteBought($ids: [uuid!]!) {
      delete_shopping_items(where: { id: { _in: $ids }, pinned: { _eq: false } }) { affected_rows }
    }`,
    { ids },
  )

// ── Push subscriptions ───────────────────────────────────────────

export const savePushSubscription = (endpoint: string, p256dh: string, auth: string) =>
  mutate(
    `mutation UpsertPushSub($object: push_subscriptions_insert_input!) {
      insert_push_subscriptions_one(
        object: $object
        on_conflict: { constraint: push_subscriptions_endpoint_key, update_columns: [p256dh, auth, user_id] }
      ) { id }
    }`,
    { object: { endpoint, p256dh, auth } },
  )

export const deletePushSubscription = (endpoint: string) =>
  mutate(
    `mutation DeletePushSub($endpoint: String!) {
      delete_push_subscriptions(where: { endpoint: { _eq: $endpoint } }) { affected_rows }
    }`,
    { endpoint },
  )

// ── Recipes (shared) ─────────────────────────────────────────────

export interface RecipeInput {
  name: string
  description: string
  type: RecipeType
  season: string
  link: string
}

export const addRecipe = (d: RecipeInput) =>
  mutate(
    `mutation InsertRecipe($object: recipes_insert_input!) {
      insert_recipes_one(object: $object) { id }
    }`,
    {
      object: {
        name: d.name,
        description: d.description,
        type: d.type,
        season: d.season,
        link: d.link,
      },
    },
  )

export const updateRecipe = (id: string, d: RecipeInput) =>
  mutate(
    `mutation UpdateRecipe($id: uuid!, $set: recipes_set_input!) {
      update_recipes_by_pk(pk_columns: { id: $id }, _set: $set) { id }
    }`,
    { id, set: d },
  )

export const deleteRecipe = (id: string) =>
  mutate(`mutation DeleteRecipe($id: uuid!) { delete_recipes_by_pk(id: $id) { id } }`, { id })

// ── App to-do list (shared) ──────────────────────────────────────

export const addTodo = (text: string) =>
  mutate(
    `mutation InsertTodo($object: todos_insert_input!) {
      insert_todos_one(object: $object) { id }
    }`,
    { object: { text, done: false } },
  )

export const toggleTodo = (id: string, done: boolean) =>
  mutate(
    `mutation UpdateTodo($id: uuid!, $done: Boolean!) {
      update_todos_by_pk(pk_columns: { id: $id }, _set: { done: $done }) { id }
    }`,
    { id, done },
  )

export const deleteTodo = (id: string) =>
  mutate(`mutation DeleteTodo($id: uuid!) { delete_todos_by_pk(id: $id) { id } }`, { id })

export const clearDoneTodos = (ids: string[]) =>
  mutate(
    `mutation DeleteDone($ids: [uuid!]!) {
      delete_todos(where: { id: { _in: $ids }, done: { _eq: true } }) { affected_rows }
    }`,
    { ids },
  )

// ── Secret list (private per user) ───────────────────────────────

export const addSecretItem = (personId: string | null, d: SecretInput) =>
  mutate(
    `mutation InsertSecretItem($object: secret_items_insert_input!) {
      insert_secret_items_one(object: $object) { id }
    }`,
    {
      object: {
        person_id: personId,
        title: d.title,
        link: d.link,
        price: d.price,
        notes: d.notes,
        status: 'idea',
        currency: 'SEK',
      },
    },
  )

export const updateSecretStatus = (id: string, status: SecretItem['status']) =>
  mutate(
    `mutation UpdateSecretStatus($id: uuid!, $status: String!) {
      update_secret_items_by_pk(pk_columns: { id: $id }, _set: { status: $status }) { id }
    }`,
    { id, status },
  )

export const deleteSecretItem = (id: string) =>
  mutate(
    `mutation DeleteSecretItem($id: uuid!) { delete_secret_items_by_pk(id: $id) { id } }`,
    { id },
  )

export const setGiftBudget = (personId: string, year: number, amount: number, existingId: string | null) =>
  existingId
    ? mutate(
        `mutation UpdateBudget($id: uuid!, $amount: numeric!) {
          update_gift_budgets_by_pk(pk_columns: { id: $id }, _set: { amount: $amount }) { id }
        }`,
        { id: existingId, amount },
      )
    : mutate(
        `mutation InsertBudget($object: gift_budgets_insert_input!) {
          insert_gift_budgets_one(object: $object) { id }
        }`,
        { object: { person_id: personId, year, amount } },
      )
