import { sveltekit } from '@sveltejs/kit/vite';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => {
	// The Cloudflare emulator (npm run dev) requires a local connection for the HYPERDRIVE binding
	// in wrangler.jsonc. The app doesn't use it locally (hooks.server.ts takes DATABASE_URL in dev),
	// so it gets the same URL, or a placeholder when there is none (CI builds).
	const env = loadEnv(mode, process.cwd(), '');
	process.env.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE ??= env.DATABASE_URL || 'postgres://localhost:5432/unused';

	return {
		plugins: [sveltekit()],
		test: {
			include: ['src/**/*.test.ts'],
			environment: 'node'
		}
	};
});
