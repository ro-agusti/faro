/** "1,5" or "1.5" → 1.5; null if empty or not a plain decimal (thousands separators are not accepted). */
export function parseDecimal(raw: string): number | null {
	const s = raw.trim().replace(',', '.');
	if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
	return Number(s);
}
