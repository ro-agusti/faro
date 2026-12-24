import { createServerClient } from '@supabase/ssr';
import type { Handle, HandleServerError } from '@sveltejs/kit';
import { sequence } from '@sveltejs/kit/hooks';
import { dev } from '$app/environment';
import { env as publicEnv } from '$env/dynamic/public';
import { env } from '$env/dynamic/private';
import { createDb, databaseUrl } from '$lib/server/db';
import { requireEnv } from '$lib/server/env';
import { getProfile } from '$lib/server/services/access';

// In development (Node) one client is kept between requests: opening a connection costs several
// round trips to Supabase. Workers can't keep it, so production opens one per request (through
// Hyperdrive when the Worker has the binding, which makes that cheap).
// It lives on globalThis because Vite reloads this module on every edit: a module variable made a
// new client each time and the old ones kept their connections, until Supabase's Session pooler
// (15 clients) was full. Idle connections are also closed after 20 s.
const devGlobal = globalThis as typeof globalThis & { __faroDevDb?: ReturnType<typeof createDb> };

const database: Handle = async ({ event, resolve }) => {
	// Hyperdrive only exists on Cloudflare: locally always DATABASE_URL
	const url = requireEnv('DATABASE_URL', dev ? env.DATABASE_URL : databaseUrl(event.platform?.env, env.DATABASE_URL));
	if (dev) {
		devGlobal.__faroDevDb ??= createDb(url, { max: 2, idleTimeout: 20 });
		event.locals.db = devGlobal.__faroDevDb.db;
		return resolve(event);
	}
	const { db, close } = createDb(url);
	event.locals.db = db;
	try {
		return await resolve(event);
	} finally {
		const closing = close();
		if (event.platform?.ctx) event.platform.ctx.waitUntil(closing);
		else await closing;
	}
};

const supabase: Handle = async ({ event, resolve }) => {
	// Created on first use, not on every request: on creation the client refreshes an expiring
	// session in the background, and in a request that never awaits auth (an asset, a 404) the
	// refresh ends after the response, so the new cookies can't be set ("Cannot use cookies.set
	// after the response has been generated") and the browser keeps a spent refresh token.
	let client: App.Locals['supabase'] | undefined;
	Object.defineProperty(event.locals, 'supabase', {
		configurable: true,
		get: () =>
			(client ??= createServerClient(
				requireEnv('PUBLIC_SUPABASE_URL', publicEnv.PUBLIC_SUPABASE_URL),
				requireEnv('PUBLIC_SUPABASE_ANON_KEY', publicEnv.PUBLIC_SUPABASE_ANON_KEY),
				{
					cookies: {
						getAll: () => event.cookies.getAll(),
						setAll: (cookies) =>
							cookies.forEach(({ name, value, options }) => event.cookies.set(name, value, { ...options, path: '/' }))
					}
				}
			))
	});

	// getUser() validates the JWT with Supabase; never trust getSession() alone on the server.
	let viewer: Awaited<ReturnType<App.Locals['getViewer']>> | undefined;
	event.locals.getViewer = async () => {
		if (viewer) return viewer;
		const { data, error } = await event.locals.supabase.auth.getUser();
		const user = error ? null : data.user;
		const profile = user ? ((await getProfile(event.locals.db, user.id)) ?? null) : null;
		viewer = { user, profile };
		return viewer;
	};

	return resolve(event, {
		filterSerializedResponseHeaders: (name) =>
			name === 'content-range' || name === 'x-supabase-api-version'
	});
};

export const handle = sequence(database, supabase);

/** The error and its causes: Drizzle wraps the Postgres error ("Failed query: …") in `cause`. */
function describeError(error: unknown): string {
	const parts: string[] = [];
	for (let e: unknown = error, depth = 0; e && depth < 5; e = (e as { cause?: unknown }).cause, depth++) {
		if (e instanceof Error) {
			const code = (e as { code?: string }).code;
			parts.push(`${e.name}${code ? ` [${code}]` : ''}: ${e.message.split('\n')[0]}`);
		} else parts.push(String(e));
	}
	const stack = error instanceof Error ? (error.stack?.split('\n').slice(1, 6).join('\n') ?? '') : '';
	return `${parts.join('\n  caused by ')}\n${stack}`;
}

export const handleError: HandleServerError = ({ error, event, status }) => {
	if (status !== 404) console.error(`[${status}] ${event.request.method} ${event.url.pathname}\n${describeError(error)}`);
	return { message: status === 404 ? 'No encontramos esa página.' : 'Algo salió mal. Probá de nuevo en un rato.' };
};
