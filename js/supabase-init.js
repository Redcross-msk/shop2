// Supabase client init (robust)
// IMPORTANT: pure JS (no <script> tags)
const FALLBACK_SUPABASE_URL = "https://eomznhuianjpodnqgrbc.supabase.co";
const FALLBACK_SUPABASE_ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvbXpuaHVpYW5qcG9kbnFncmJjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTU1ODU1MTMsImV4cCI6MjA3MTE2MTUxM30.b8f55U4vPchQLHHnl_fejKnFHobtR1Dr9JEcyXuCUxw";
const SUPABASE_URL = (window.__APP_ENV__ && window.__APP_ENV__.SUPABASE_URL) || FALLBACK_SUPABASE_URL;
const SUPABASE_ANON = (window.__APP_ENV__ && window.__APP_ENV__.SUPABASE_ANON) || FALLBACK_SUPABASE_ANON;

(function initSupabaseClient(){
  function create() {
    try {
      const lib = (typeof window !== 'undefined') ? window.supabase : undefined; // UMD объект из CDN
      if (lib && typeof lib.createClient === 'function') {
        const client = lib.createClient(SUPABASE_URL, SUPABASE_ANON);
        window.__supabaseClient = client;
        window.dispatchEvent(new Event('supabase-ready'));
        return true;
      }
    } catch (e) {
      console.warn('Supabase init failed:', e);
    }
    return false;
  }
  if (!create()) {
    const id = setInterval(() => { if (create()) clearInterval(id) }, 50);
    setTimeout(() => clearInterval(id), 5000);
  }
})();


