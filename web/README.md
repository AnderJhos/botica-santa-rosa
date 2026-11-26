# Botica Santa Rosa · Aplicación web

React 19 + Vite · Supabase (Auth + PostgreSQL + Realtime) · Motion.

## Correr en local
```bash
npm install
cp .env.example .env.local   # pon VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY
npm run dev
```
Sin variables de Supabase la app funciona en **modo demo** (datos en el navegador, cuenta `farmaceutico@demo.pe` / `demo1234`).

## Base de datos
Ejecuta `supabase/schema.sql` en Supabase → SQL Editor. Para hacer administrador a un usuario ya registrado:
```sql
insert into public.admins (uid) select id from auth.users where email = 'correo@ejemplo.com';
```

## Publicar (Vercel o Netlify)
- Build command: `npm run build` · Output: `dist`
- Variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_URL` (URL de la API en Render)
- `vercel.json` y `public/_redirects` ya configuran las rutas de la SPA.
- En Supabase → Authentication → URL Configuration, pon la URL publicada como *Site URL*.
