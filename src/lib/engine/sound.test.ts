import { describe, expect, it, vi } from 'vitest';
import { playSound } from './audio';
import { SOUND_MEANINGS, SOUND_TIMING, soundDuration, soundSchedule } from './sound';

describe('soundSchedule', () => {
	it('short ~1 s, long 4–6 s, one second apart', () => {
		expect(SOUND_TIMING.short).toBe(1);
		expect(SOUND_TIMING.long).toBeGreaterThanOrEqual(4);
		expect(SOUND_TIMING.long).toBeLessThanOrEqual(6);
		expect(soundSchedule('LSS')).toEqual([
			{ start: 0, duration: 5, long: true },
			{ start: 6, duration: 1, long: false },
			{ start: 8, duration: 1, long: false }
		]);
		expect(soundDuration('LSS')).toBe(9);
		expect(soundDuration('S')).toBe(1);
	});

	it('rejects anything but S and L', () => {
		expect(() => soundSchedule('SX')).toThrow('solo S y L');
		expect(() => soundSchedule('')).toThrow();
	});
});

describe('SOUND_MEANINGS', () => {
	it('one meaning per pattern within each context', () => {
		for (const ctx of ['maneuver', 'restricted_visibility'] as const) {
			const patterns = SOUND_MEANINGS.filter((m) => m.context === ctx).map((m) => m.pattern);
			expect(new Set(patterns).size).toBe(patterns.length);
		}
	});

	it.each([
		['S', 'maneuver', 'Caigo a estribor'],
		['SS', 'maneuver', 'Caigo a babor'],
		['SSS', 'maneuver', 'Estoy dando atrás'],
		['SSSSS', 'maneuver', 'No entiendo sus intenciones'],
		['L', 'restricted_visibility', 'con arrancada'],
		['LL', 'restricted_visibility', 'sin arrancada'],
		['LSS', 'restricted_visibility', 'Velero']
	] as const)('%s (%s) → %s', (pattern, context, meaning) => {
		const m = SOUND_MEANINGS.find((x) => x.pattern === pattern && x.context === context);
		expect(m?.meaning).toContain(meaning);
	});
});

describe('playSound (Web Audio)', () => {
	function fakeContext() {
		const param = () => ({ value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), cancelScheduledValues: vi.fn() });
		const gain = { gain: param(), connect: vi.fn() };
		const osc = { type: '', frequency: param(), connect: vi.fn(), start: vi.fn(), stop: vi.fn(), onended: null as null | (() => void) };
		const ctx = { currentTime: 0, destination: {}, createGain: () => gain, createOscillator: () => osc };
		return { ctx: ctx as unknown as AudioContext, gain, osc };
	}

	it('schedules one ramp up per blast and stops at the end of the pattern', async () => {
		const { ctx, gain, osc } = fakeContext();
		const { done } = playSound('LSS', ctx);
		expect(gain.gain.linearRampToValueAtTime).toHaveBeenCalledTimes(6); // up and down × 3 blasts
		expect(osc.start).toHaveBeenCalledWith(0.05);
		expect(osc.stop).toHaveBeenCalledWith(0.05 + 9);
		osc.onended!();
		await expect(done).resolves.toBeUndefined();
	});
});
