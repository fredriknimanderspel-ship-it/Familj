import { useLiveQuery } from './useLiveQuery'
import type { FamilyEvent, Gift, GiftBudget, Person, PushSubscription, Recipe, SecretItem, ShoppingItem, Todo } from './types'

const EVENTS_SUB = `
subscription EventsSub {
  events(order_by: { start: asc }) {
    id
    user_id
    title
    description
    start
    end
    all_day
    category
    gift
    member_ids
    responsible
    recurrence
    parent_id
    occurrence_date
    reminder_enabled
    reminder_days_before
    reminder_sent_dates
    created_at
  }
}`

const PEOPLE_SUB = `
subscription PeopleSub {
  people(order_by: { name: asc }) {
    id
    user_id
    name
    birth_date
    relation
    notes
    responsible
    created_at
  }
}`

const GIFTS_SUB = `
subscription GiftsSub($year: Int!) {
  gifts(where: { year: { _eq: $year } }, order_by: { created_at: asc }) {
    id
    user_id
    person_id
    year
    title
    link
    price
    currency
    status
    notes
    buyer
    created_at
  }
  gift_budgets(where: { year: { _eq: $year } }) {
    id
    person_id
    year
    amount
  }
}`

const SHOPPING_SUB = `
subscription ShoppingSub {
  shopping_items(order_by: { created_at: asc }) {
    id
    user_id
    item
    amount
    bought
    pinned
    created_at
  }
}`

export function useShopping() {
  const { data, loading } = useLiveQuery<{ shopping_items: ShoppingItem[] }>(SHOPPING_SUB)
  return { items: data?.shopping_items ?? [], loading }
}

const SECRET_SUB = `
subscription SecretSub {
  secret_items(order_by: { created_at: asc }) {
    id
    user_id
    person_id
    title
    link
    price
    currency
    status
    notes
    created_at
  }
}`

const TODOS_SUB = `
subscription TodosSub {
  todos(order_by: { created_at: asc }) {
    id
    user_id
    text
    done
    created_at
  }
}`

const PUSH_SUBS_SUB = `
subscription PushSubsSub {
  push_subscriptions(order_by: { created_at: desc }) {
    id
    user_id
    endpoint
    created_at
  }
}`

/** This user's own push subscriptions (row-level filtered by Hasura). */
export function useMyPushSubscriptions() {
  const { data, loading, error } = useLiveQuery<{ push_subscriptions: PushSubscription[] }>(PUSH_SUBS_SUB)
  return { subs: data?.push_subscriptions ?? [], loading, error }
}

const RECIPES_SUB = `
subscription RecipesSub {
  recipes(order_by: { name: asc }) {
    id
    user_id
    name
    description
    type
    season
    link
    created_at
  }
}`

/** Shared recipe list, live-synced between both partners. */
export function useRecipes() {
  const { data, loading, error } = useLiveQuery<{ recipes: Recipe[] }>(RECIPES_SUB)
  return { recipes: data?.recipes ?? [], loading, error }
}

/** Shared app to-do list, live-synced between both partners. */
export function useTodos() {
  const { data, loading, error } = useLiveQuery<{ todos: Todo[] }>(TODOS_SUB)
  return { todos: data?.todos ?? [], loading, error }
}

/** Private per-user secret list (row-level security keeps it per-owner). */
export function useSecret() {
  const { data, loading } = useLiveQuery<{ secret_items: SecretItem[] }>(SECRET_SUB)
  return { items: data?.secret_items ?? [], loading }
}

/** Shared events, live-synced between both partners. */
export function useEvents() {
  const { data, loading } = useLiveQuery<{ events: FamilyEvent[] }>(EVENTS_SUB)
  return { events: data?.events ?? [], loading }
}

export function usePeople() {
  const { data, loading } = useLiveQuery<{ people: Person[] }>(PEOPLE_SUB)
  return { people: data?.people ?? [], loading }
}

// Legacy shape without `buyer` — used as a read fallback until migration
// 20260108000000_gifts_buyer has been applied to the database.
const GIFTS_SUB_LEGACY = `
subscription GiftsSubLegacy($year: Int!) {
  gifts(where: { year: { _eq: $year } }, order_by: { created_at: asc }) {
    id
    user_id
    person_id
    year
    title
    link
    price
    currency
    status
    notes
    created_at
  }
  gift_budgets(where: { year: { _eq: $year } }) {
    id
    person_id
    year
    amount
  }
}`

export function useGifts(year: number) {
  const primary = useLiveQuery<{ gifts: Gift[]; gift_budgets: GiftBudget[] }>(GIFTS_SUB, { year })
  const legacy = useLiveQuery<{ gifts: Gift[]; gift_budgets: GiftBudget[] }>(GIFTS_SUB_LEGACY, { year })
  // If the DB is missing the `buyer` column, the primary query fails validation —
  // fall back to the legacy subscription so existing gifts stay visible.
  const useLegacy = !!primary.error && /buyer/i.test(primary.error) && !legacy.error
  const src = useLegacy ? legacy : primary
  const gifts = (src.data?.gifts ?? []).map((g) => ({ ...g, buyer: g.buyer ?? '' }))
  return { gifts, budgets: src.data?.gift_budgets ?? [], loading: src.loading }
}
