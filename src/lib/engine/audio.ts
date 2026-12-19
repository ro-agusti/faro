/**
 * Plays a sound signal with Web Audio (browser only). Timing comes from soundSchedule.
 */
import { soundDuration, soundSchedule } from './sound';

const FREQUENCY = 180; // Hz: a ship's whistle is low
const RAMP = 0.03; // s, avoids clicks

/** Plays `pattern` ("LSS"…). Resolves when it ends; call the returned stop() to cut it. */
export function playSound(pattern: string, ctx: AudioContext = new AudioContext()): { done: Promise<void>; stop: () => void } {
	const start = ctx.currentTime + 0.05;
	const gain = ctx.createGain();
	gain.gain.setValueAtTime(0, start);
	gain.connect(ctx.destination);

	const osc = ctx.createOscillator();
	osc.type = 'sawtooth';
	osc.frequency.value = FREQUENCY;
	osc.connect(gain);

	for (const b of soundSchedule(pattern)) {
		const t0 = start + b.start;
		const t1 = t0 + b.duration;
		gain.gain.setValueAtTime(0, t0);
		gain.gain.linearRampToValueAtTime(0.3, t0 + RAMP);
		gain.gain.setValueAtTime(0.3, t1 - RAMP);
		gain.gain.linearRampToValueAtTime(0, t1);
	}

	const end = start + soundDuration(pattern);
	osc.start(start);
	osc.stop(end);
	const done = new Promise<void>((resolve) => (osc.onended = () => resolve()));
	return {
		done,
		stop: () => {
			gain.gain.cancelScheduledValues(ctx.currentTime);
			gain.gain.setValueAtTime(0, ctx.currentTime);
			osc.stop();
		}
	};
}
