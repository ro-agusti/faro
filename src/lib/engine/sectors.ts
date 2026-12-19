/**
 * Arcs of visibility (RIPA, regla 21). Bearings are relative to the vessel's heading,
 * measured clockwise: 0° = right ahead, 90° = starboard beam, 180° = astern, 270° = port beam.
 */
import type { View } from './visual';

export type Sector = 'masthead' | 'side_stbd' | 'side_port' | 'stern' | 'towing' | 'all_round';

/** [from, to] clockwise, inclusive. */
export const SECTOR_ARCS: Record<Sector, [number, number]> = {
	masthead: [247.5, 112.5], // 225°: from 22.5° abaft the port beam to 22.5° abaft the starboard beam
	side_stbd: [0, 112.5], // 112.5°
	side_port: [247.5, 360], // 112.5°
	stern: [112.5, 247.5], // 135°
	towing: [112.5, 247.5], // same arc as the stern light
	all_round: [0, 360]
};

/** Where the observer stands, as a relative bearing from the vessel. */
export const VIEW_BEARING: Record<View, number> = { bow: 0, starboard: 90, stern: 180, port: 270 };

export function arcWidth(sector: Sector): number {
	const [from, to] = SECTOR_ARCS[sector];
	return from <= to ? to - from : 360 - from + to;
}

export function isVisibleFrom(sector: Sector, bearing: number): boolean {
	const b = ((bearing % 360) + 360) % 360;
	const [from, to] = SECTOR_ARCS[sector];
	if (sector === 'all_round') return true;
	if (from <= to) return (b >= from && b <= to) || (to === 360 && b === 0);
	return b >= from || b <= to;
}
