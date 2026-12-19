import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { Db } from '$lib/server/db';
import type { Profile } from '$lib/server/db/schema';

declare global {
	namespace App {
		interface Locals {
			db: Db;
			supabase: SupabaseClient;
			getViewer: () => Promise<{ user: User | null; profile: Profile | null }>;
		}
		interface Platform {
			env?: Record<string, unknown>;
			ctx?: { waitUntil(promise: Promise<unknown>): void };
		}
	}
}

export {};
