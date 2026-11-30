import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const db = url && key ? createClient(url, key) : null

export type Participant = { id: string; name: string }
export type Contribution = {
  item_id: string
  participant_id: string
  participant_name: string
  amount: number
}

const storageKey = 'posada-device-key'

export function getDeviceKey(create = false) {
  const saved = localStorage.getItem(storageKey)
  if (saved || !create) return saved
  const token = crypto.randomUUID()
  localStorage.setItem(storageKey, token)
  return token
}
