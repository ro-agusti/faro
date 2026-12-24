/**
 * Engine explorers (/practice/lights, /buoys, /sounds): what is shown lives in the URL
 * (?vessel=trawling&view=bow&time=night), so it works without JS and can be shared.
 */

/** `value` if it is one of `allowed`, else `fallback`. */
export function oneOf<T extends string>(allowed: readonly T[], value: string | null, fallback: T): T {
	return allowed.includes(value as T) ? (value as T) : fallback;
}

/** Link to the same page with some params changed (null removes one). */
export function withParams(current: URLSearchParams, changes: Record<string, string | null>): string {
	const next = new URLSearchParams(current);
	for (const [k, v] of Object.entries(changes)) {
		if (v === null) next.delete(k);
		else next.set(k, v);
	}
	return `?${next}`;
}

/** The item before and after `value` in `list`, wrapping around. */
export function neighbors<T>(list: readonly T[], value: T): { prev: T; next: T } {
	const i = Math.max(0, list.indexOf(value));
	return { prev: list[(i - 1 + list.length) % list.length], next: list[(i + 1) % list.length] };
}
