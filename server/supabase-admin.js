const { createClient } = require('@supabase/supabase-js')

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const service = process.env.SUPABASE_SERVICE_ROLE_KEY  // только на сервере!

if (!url || !service) {
  console.warn('[supabase-admin] нет URL или SERVICE_ROLE_KEY')
}

const supabaseAdmin = createClient(url || '', service || '')

module.exports = { supabaseAdmin }

// Пример использования в server.js:
// const { supabaseAdmin } = require('./server/supabase-admin')
// await supabaseAdmin.auth.admin.inviteUserByEmail('mail@example.com')
// Никогда не прокидывайте SUPABASE_SERVICE_ROLE_KEY в браузер.


