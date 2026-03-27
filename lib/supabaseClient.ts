import { createClient } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL as string
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON as string

if (!url || !anon) {
  console.warn('[supabaseClient] NEXT_PUBLIC_SUPABASE_URL/ANON не заданы')
}

export const supabaseBrowser = createClient(url || '', anon || '')

// Использование в client-компонентах:
// import { supabaseBrowser } from '@/lib/supabaseClient'
// const { data, error } = await supabaseBrowser.auth.signInWithPassword({ email, password })
// Важно: этот клиент — только для Next-компонентов. Не подключайте его из admin.html/account.html (там CDN).


