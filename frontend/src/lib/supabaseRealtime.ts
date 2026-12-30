import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || ''
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || ''

export const isSupabaseRealtimeConfigured =
  Boolean(supabaseUrl) && Boolean(supabaseAnonKey)

let cachedClient: SupabaseClient | null = null

export function getSupabaseRealtimeClient(): SupabaseClient | null {
  if (!isSupabaseRealtimeConfigured) return null
  if (cachedClient) return cachedClient
  cachedClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  })
  return cachedClient
}
