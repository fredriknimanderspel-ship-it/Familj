export type EventCategory = 'family' | 'birthday' | 'holiday' | 'work' | 'other'

export interface FamilyEvent {
  id: string
  user_id: string | null
  title: string
  description: string
  start: string // ISO timestamp
  end: string | null
  all_day: boolean
  category: EventCategory
  gift: boolean
  member_ids: string[]
  responsible: string | null
  recurrence: string | null // JSON RecurrenceRule; null = one-off
  parent_id: string | null // set on single-occurrence overrides
  occurrence_date: string | null
  reminder_enabled: boolean // push reminder yes/no
  reminder_days_before: number // 0 = same day, 1-7 = N days prior
  reminder_sent_dates: string[] // occurrence dates already reminded
  created_at: string
}

export interface Person {
  id: string
  user_id: string | null
  name: string
  birth_date: string // YYYY-MM-DD
  relation: string
  notes: string
  responsible: boolean // selectable as event "responsible"; pinned to top of Birthdays list
  created_at: string
}

export type GiftStatus = 'idea' | 'ordered' | 'bought' | 'wrapped'

export interface ShoppingItem {
  id: string
  user_id: string | null
  item: string
  amount: string
  bought: boolean
  pinned: boolean
  created_at: string
}

export interface Gift {
  id: string
  user_id: string | null
  person_id: string
  year: number
  title: string
  link: string
  price: number
  currency: string
  status: GiftStatus
  notes: string
  buyer: string
  created_at: string
}

export interface GiftBudget {
  id: string
  person_id: string
  year: number
  amount: number
}

export interface PushSubscription {
  id: string
  user_id: string | null
  endpoint: string
  created_at: string
}

export type RecipeType = 'weekday' | 'cooking' | 'festive'

export interface Recipe {
  id: string
  user_id: string | null
  name: string
  description: string
  type: RecipeType
  season: string
  link: string
  created_at: string
}

export interface Todo {
  id: string
  user_id: string | null
  text: string
  done: boolean
  created_at: string
}

/** Private per-user list (secret_items) — only visible to its owner. */
export interface SecretItem {
  id: string
  user_id: string | null
  person_id: string | null
  title: string
  link: string
  price: number
  currency: string
  status: GiftStatus
  notes: string
  created_at: string
}

export const EVENT_CATEGORIES: { value: EventCategory; label: string; color: string }[] = [
  { value: 'family', label: 'Family', color: '#8b5cf6' },
  { value: 'birthday', label: 'Birthday', color: '#ec4899' },
  { value: 'holiday', label: 'Holiday', color: '#dc2626' },
  { value: 'work', label: 'Work', color: '#0ea5e9' },
  { value: 'other', label: 'Other', color: '#64748b' },
]

export const GIFT_STATUSES: { value: GiftStatus; label: string }[] = [
  { value: 'idea', label: 'Idea' },
  { value: 'ordered', label: 'Ordered' },
  { value: 'bought', label: 'Bought' },
  { value: 'wrapped', label: 'Wrapped' },
]
