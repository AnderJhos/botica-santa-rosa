// Conexión a Supabase. La "anon key" es pública por diseño: la seguridad la dan las políticas RLS de PostgreSQL.
// Se lee de .env (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY). Sin ellas, la app funciona en MODO DEMO (datos en el navegador).
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || ''
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || ''
export const MODO_DEMO = !SUPABASE_URL || !SUPABASE_ANON_KEY
