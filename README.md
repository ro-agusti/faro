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
2. **Authentication → Sign In / Providers**: apagar **Allow new users to sign up**. Las cuentas las crea solo el panel.
3. Migraciones:

```bash
npm run db:generate
npm run db:migrate
```

4. Crear al primer admin:

```bash
npm run create-admin -- admin@escuela.com
```

Muestra una contraseña temporal: con ella se entra a `/login` y la app pide elegir una nueva. Si se pierde, se corre de nuevo y genera otra.

**Google (opcional, apagado por defecto)**: crear el cliente OAuth en Google Cloud Console, activar el proveedor en Supabase con el Client ID y Secret, agregar `http://localhost:5173/auth/callback` y la URL de producción en **Authentication → URL Configuration**, y poner `GOOGLE_LOGIN=true` en `.env` y en Cloudflare.

## 3. Cloudflare

```bash
npx wrangler secret put DATABASE_URL
npx wrangler secret put PUBLIC_SUPABASE_URL
npx wrangler secret put PUBLIC_SUPABASE_ANON_KEY
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npm run build && npx wrangler deploy
```

`SUPABASE_SERVICE_ROLE_KEY` (Supabase → Project Settings → API) la usa solo el servidor para crear cuentas con contraseña temporal desde el panel. Nunca con prefijo `PUBLIC_`.

`DATABASE_URL` es el **Session pooler** de Supabase (puerto 5432), no el de modo transacción (6543). En producción la app se conecta a través de **Hyperdrive** (binding `HYPERDRIVE` en `wrangler.jsonc`), que mantiene las conexiones abiertas; se creó con:

```bash
npx wrangler hyperdrive create faro-db --connection-string="<el Session pooler de Supabase>"
```

Si la base cambia, actualizalo con `npx wrangler hyperdrive update <id> --connection-string=...` y cambiá también el secret `DATABASE_URL`.

## Cómo funciona el acceso

- **Contraseña temporal**: el instructor crea las cuentas desde `/instructor/students` (pegando una lista) con `must_change_password = true`; el guard manda a `/change-password` hasta que la cambie. Si alguien se la olvida, el instructor le genera otra.
- **Google + lista autorizada** (solo con `GOOGLE_LOGIN=true`): el admin carga emails en `allowed_emails`. Al volver de Google, `/auth/callback` llama a `finishSignIn`: si el email no está habilitado, cierra la sesión en el servidor.
- Guards reutilizables en `src/lib/server/guards.ts`: `requireProfile` para alumnos y `requireRole` para el panel.

**Pendiente si se prende Google**: Supabase crea el usuario en `auth.users` antes de que la app lo rechace (queda sin perfil y sin acceso). Para bloquearlo antes, sumar un *Before User Created Hook* en Supabase que consulte `allowed_emails`.

## Estructura

```
src/lib/server/db/schema.ts      tablas Drizzle (el modelo del tablero)
src/lib/server/services/         lógica: access, sign-in…
src/lib/server/guards.ts         protección de rutas
src/lib/engine/                  motor de luces, balizas y sonidos (TS puro)
src/lib/components/ui/           Button, TextField, SelectField, TextAreaField, Alert, Badge (reutilizables)
src/routes/(auth)                login, callback, change-password, logout
src/routes/(app)                 alumno
src/routes/(instructor)          panel
```
