'use client'
import { useState } from 'react'
import { supabaseBrowser } from '@/lib/supabaseClient'

export default function TestAuth() {
  const [msg, setMsg] = useState('')
  return (
    <div style={{ padding: 24 }}>
      <button onClick={async ()=>{
        const { data, error } = await supabaseBrowser.auth.signInWithPassword({
          email: 'test@example.com', password: 'password123'
        })
        setMsg(error ? error.message : JSON.stringify(data))
      }}>Test Login</button>
      <pre>{msg}</pre>
    </div>
  )
}


