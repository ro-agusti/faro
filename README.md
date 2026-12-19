# Faro

App de teoría náutica para la escuela: SvelteKit + Drizzle + Supabase (Postgres y Auth) en Cloudflare.

## 1. Crear el proyecto

```bash
npx sv create faro          # template minimal, TypeScript
cd faro
npm i drizzle-orm postgres @supabase/ssr @supabase/supabase-js ts-fsrs
npm i -D drizzle-kit @sveltejs/adapter-cloudflare wrangler vitest @electric-sql/pglite
```

Copiá encima los archivos de este paquete (`src/`, `drizzle.config.ts`, `svelte.config.js`, `wrangler.jsonc`, `.env.example`) y agregá a `package.json`:

```json
"scripts": {
  "db:generate": "drizzle-kit generate",
  "db:migrate": "drizzle-kit migrate",
  "test": "vitest"
}
```

Poné el logo de la escuela en `static/logo.svg` y sus colores en `src/app.css`.

## 2. Supabase

1. Crear el proyecto y copiar `.env.example` a `.env` con las URLs y claves.
2. **Authentication → Providers → Google**: activarlo con el Client ID y Secret de Google Cloud Console.
3. **Authentication → URL Configuration**: agregar `http://localhost:5173/auth/callback` y la URL de producción `/auth/callback`.
4. Migraciones:

```bash
npm run db:generate
npm run db:migrate
```

5. Habilitar al primer admin (SQL Editor):

```sql
insert into allowed_emails (email, role) values ('admin@escuela.com', 'admin');
```

Esa persona entra con Google y la app le crea el perfil de admin.

## 3. Cloudflare

```bash
npx wrangler secret put DATABASE_URL
npx wrangler secret put PUBLIC_SUPABASE_URL
npx wrangler secret put PUBLIC_SUPABASE_ANON_KEY
npm run build && npx wrangler deploy
```

`DATABASE_URL` tiene que ser el pooler de Supabase en modo transacción (puerto 6543). Más adelante se puede cambiar por Hyperdrive.

## Cómo funciona el acceso

- **Google + lista autorizada**: el admin carga emails en `allowed_emails`. Al volver de Google, `/auth/callback` llama a `finishSignIn`: si el email no está habilitado, cierra la sesión en el servidor.
- **Contraseña temporal**: el admin crea la cuenta (paso 5 del roadmap) con `must_change_password = true`; el guard manda a `/change-password` hasta que la cambie.
- Guards reutilizables en `src/lib/server/guards.ts`: `requireProfile` para alumnos y `requireRole` para el panel.

**Pendiente**: con Google, Supabase crea el usuario en `auth.users` antes de que la app lo rechace (queda sin perfil y sin acceso). Para bloquearlo antes, sumar un *Before User Created Hook* en Supabase que consulte `allowed_emails`.

## Estructura

```
src/lib/server/db/schema.ts      tablas Drizzle (el modelo del tablero)
src/lib/server/services/         lógica: access, sign-in…
src/lib/server/guards.ts         protección de rutas
src/lib/engine/                  motor de luces, balizas y sonidos (TS puro)
src/lib/components/ui/           Button, TextField, Alert (reutilizables)
src/routes/(auth)                login, callback, change-password, logout
src/routes/(app)                 alumno
src/routes/(instructor)          panel
```
