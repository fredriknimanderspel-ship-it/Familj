import { nhost } from './nhost'
import type { EventCategory, GiftStatus } from './types'

export interface EventInput {
  title: string
  description: string
  start: string
  end: string | null
  all_day: boolean
  category: EventCategory
}

export interface PersonInput {
  name: string
  birth_date: string
  relation: string
  notes: string
}

export interface GiftInput {
  title: string
  link: string
  price: number
  notes: string
}

async function mutate<T = unknown>(doc: string, variables?: Record<string, unknown>): Promise<T> {
  const res = await nhost.graphql.request<T>({ document: doc, variables })
  if (res.error) {
    const e = res.error as { message?: unknown }
    throw new Error(typeof e.message === 'string' ? e.message : JSON.stringify(e.message))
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
        status: 'idea',
        currency: 'NOK',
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

export const deleteGift = (id: string) =>
  mutate(`mutation DeleteGift($id: uuid!) { delete_gifts_by_pk(id: $id) { id } }`, { id })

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
