/**
 * Serializes a Scene to an SVG string. Blinking lights use SMIL (<animate>, discrete),
 * so the SVG animates on its own, with no JavaScript.
 * Input is engine data only (never user text), so the output is safe for {@html}.
 */
import { timelineKeyframes, type Segment } from './rhythm';
import { HEIGHT, LIGHT_FILL, WIDTH, type Primitive, type Scene } from './scene';

const n = (v: number) => String(Math.round(v * 100) / 100);
const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** SMIL attributes for one timeline: opacity on/off and, for alternating lights, the color. */
export function blinkAnimation(timeline: Segment[]): { dur: number; keyTimes: string; opacity: string; fill: string } {
	const dur = timeline.reduce((s, x) => s + x.duration, 0);
	const frames = timelineKeyframes(timeline);
	let lastColor = timeline.find((s) => s.on)?.color ?? 'white';
	const fills = timeline.map((s) => {
		if (s.on && s.color) lastColor = s.color;
		return LIGHT_FILL[lastColor];
	});
	return {
		dur,
		keyTimes: frames.map((f) => n(f.offset / 100)).join(';'),
		opacity: frames.map((f) => (f.on ? '1' : '0')).join(';'),
		fill: fills.join(';')
	};
}

function animate(a: ReturnType<typeof blinkAnimation>, alternating: boolean): string {
	const common = `dur="${n(a.dur)}s" keyTimes="${a.keyTimes}" calcMode="discrete" repeatCount="indefinite"`;
	return (
		`<animate attributeName="opacity" values="${a.opacity}" ${common}/>` +
		(alternating ? `<animate attributeName="fill" values="${a.fill}" ${common}/>` : '')
	);
}

function primitive(p: Primitive): string {
	switch (p.type) {
		case 'rect':
			return `<rect x="${n(p.x)}" y="${n(p.y)}" width="${n(p.width)}" height="${n(p.height)}" fill="${p.fill}"/>`;
		case 'polygon':
			return `<polygon points="${p.points.map(([x, y]) => `${n(x)},${n(y)}`).join(' ')}" fill="${p.fill}"${p.stroke ? ` stroke="${p.stroke}"` : ''}/>`;
		case 'circle':
			return `<circle cx="${n(p.cx)}" cy="${n(p.cy)}" r="${n(p.r)}" fill="${p.fill}"/>`;
		case 'line':
			return `<line x1="${n(p.from[0])}" y1="${n(p.from[1])}" x2="${n(p.to[0])}" y2="${n(p.to[1])}" stroke="${p.stroke}" stroke-width="${n(p.width)}" stroke-linecap="round"/>`;
		case 'light': {
			const fill = LIGHT_FILL[p.color];
			const alternating = new Set(p.timeline?.filter((s) => s.on).map((s) => s.color)).size > 1;
			const anim = p.timeline ? animate(blinkAnimation(p.timeline), alternating) : '';
			return (
				`<g class="light" fill="${fill}">${anim}` +
				`<circle cx="${n(p.cx)}" cy="${n(p.cy)}" r="${n(p.r * 2.6)}" opacity="0.25"/>` +
				`<circle cx="${n(p.cx)}" cy="${n(p.cy)}" r="${n(p.r)}"/></g>`
			);
		}
	}
}

export function sceneToSvg(scene: Scene, label: string): string {
	return (
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${attr(label)}">` +
		scene.primitives.map(primitive).join('') +
		'</svg>'
	);
}
