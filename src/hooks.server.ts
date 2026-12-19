import { createServerClient } from '@supabase/ssr';
import type { Handle } from '@sveltejs/kit';
import { sequence } from '@sveltejs/kit/hooks';
import { env as publicEnv } from '$env/dynamic/public';
import { env } from '$env/dynamic/private';
import { createDb } from '$lib/server/db';
import { getProfile } from '$lib/server/services/access';

/** Fails with a clear message instead of a confusing driver error when a variable is missing. */
function requireEnv(name: string, value: string | undefined): string {
	if (!value) throw new Error(`Falta la variable de entorno ${name} (ver .env.example)`);
	return value;
}

const database: Handle = async ({ event, resolve }) => {
	const { db, close } = createDb(requireEnv('DATABASE_URL', env.DATABASE_URL));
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
	event.locals.supabase = createServerClient(
		requireEnv('PUBLIC_SUPABASE_URL', publicEnv.PUBLIC_SUPABASE_URL),
		requireEnv('PUBLIC_SUPABASE_ANON_KEY', publicEnv.PUBLIC_SUPABASE_ANON_KEY),
		{
			cookies: {
				getAll: () => event.cookies.getAll(),
				setAll: (cookies) =>
					cookies.forEach(({ name, value, options }) =>
						event.cookies.set(name, value, { ...options, path: '/' })
					)
			}
		}
	);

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
