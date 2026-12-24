import type { IconName } from '$lib/components/ui/icons';

export type NavLink = {
	href: string;
	label: string;
	icon: IconName;
	/** One short line under the label, so the menu explains itself. */
	hint?: string;
};

/**
 * The link that matches the current page: the deepest one wins, so "/instructor" is not
 * active on "/instructor/groups". The home link ("/") only matches itself.
 */
export function activeHref(hrefs: string[], pathname: string): string | undefined {
	return hrefs
		.filter((h) => pathname === h || (h !== '/' && pathname.startsWith(`${h}/`)))
		.sort((a, b) => b.length - a.length)[0];
}
