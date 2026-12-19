import { describe, expect, it } from 'vitest';
import { buildScene, LIGHT_FILL, PAINT_FILL, type Primitive } from './scene';
import { blinkAnimation, sceneToSvg } from './svg';
import { lightTimeline } from './rhythm';
import { BUOY_KINDS, TIMES, VESSEL_KINDS, VIEWS, parseVisual, type VisualSpec } from './visual';

const lights = (spec: VisualSpec) => buildScene(spec).primitives.filter((p): p is Extract<Primitive, { type: 'light' }> => p.type === 'light');

describe('buildScene', () => {
	it.each(VESSEL_KINDS.flatMap((v) => VIEWS.flatMap((view) => TIMES.map((time) => ({ kind: 'vessel' as const, vessel: v, view, time })))))(
		'vessel $vessel $view $time renders inside the box',
		(spec) => {
			const scene = buildScene(spec);
			for (const p of scene.primitives) {
				const pts = p.type === 'polygon' ? p.points : p.type === 'line' ? [p.from, p.to] : p.type === 'rect' ? [[p.x, p.y]] : [[p.cx, p.cy]];
				for (const [x, y] of pts) {
					expect(x).toBeGreaterThanOrEqual(0);
					expect(x).toBeLessThanOrEqual(200);
					expect(y).toBeGreaterThanOrEqual(0);
					expect(y).toBeLessThanOrEqual(140);
				}
			}
		}
	);

	it('night vessels show their lights; day vessels show none', () => {
		expect(lights(parseVisual('vessel:power_lt50:bow:night'))).toHaveLength(3);
		expect(lights(parseVisual('vessel:power_lt50:bow:day'))).toHaveLength(0);
	});

	it('day shapes are drawn black, top to bottom (aground: three balls)', () => {
		const balls = buildScene(parseVisual('vessel:aground:port:day')).primitives.filter((p) => p.type === 'circle');
		expect(balls).toHaveLength(3);
		expect(balls.every((b) => b.type === 'circle' && b.fill === PAINT_FILL.black)).toBe(true);
		const ys = balls.map((b) => (b.type === 'circle' ? b.cy : 0));
		expect([...ys].sort((a, b) => a - b)).toEqual(ys);
	});

	it('only the hovercraft light blinks among vessel lights', () => {
		expect(lights(parseVisual('vessel:hovercraft:stern:night')).filter((l) => l.timeline)).toHaveLength(1);
		expect(lights(parseVisual('vessel:power_ge50:port:night')).some((l) => l.timeline)).toBe(false);
	});

	it.each(BUOY_KINDS)('buoy %s: painted by day, one blinking light by night', (buoy) => {
		const day = buildScene({ kind: 'buoy', buoy, time: 'day' });
		expect(day.primitives.some((p) => p.type === 'light')).toBe(false);
		const night = lights({ kind: 'buoy', buoy, time: 'night' });
		expect(night).toHaveLength(1);
		expect(night[0].timeline).toBeDefined();
	});

	it('cardinal north by day uses black over yellow', () => {
		const fills = buildScene(parseVisual('buoy:cardinal_n:day')).primitives.filter((p) => p.type === 'polygon').map((p) => (p as { fill: string }).fill);
		expect(fills).toEqual(expect.arrayContaining([PAINT_FILL.black, PAINT_FILL.yellow]));
	});

	it('a light code renders a single blinking light at night', () => {
		const scene = buildScene(parseVisual('light:Q(6)+LFl:15:white'));
		expect(scene.time).toBe('night');
		expect(lights(parseVisual('light:Q(6)+LFl:15:white'))[0].timeline).toEqual(lightTimeline('Q(6)+LFl', 15, ['white']));
	});

	it('sounds have no scene', () => {
		expect(() => buildScene({ kind: 'sound', pattern: 'S' })).toThrow();
	});
});

describe('sceneToSvg', () => {
	it('produces an accessible SVG with escaped label', () => {
		const svg = sceneToSvg(buildScene(parseVisual('vessel:trawling:bow:night')), 'Buque "de noche" <x>');
		expect(svg.startsWith('<svg')).toBe(true);
		expect(svg).toContain('role="img"');
		expect(svg).toContain('aria-label="Buque &quot;de noche&quot; &lt;x>"');
		expect(svg).toContain(LIGHT_FILL.green);
	});

	it('animates blinking lights with discrete SMIL', () => {
		const svg = sceneToSvg(buildScene(parseVisual('light:Fl(2):5:white')), 'Luz');
		expect(svg).toContain('<animate attributeName="opacity" values="1;0;1;0" dur="5s" keyTimes="0;0.1;0.3;0.4" calcMode="discrete"');
		expect(svg).not.toContain('attributeName="fill"');
	});

	it('alternating lights also animate their color', () => {
		const a = blinkAnimation(lightTimeline('Al', 3, ['blue', 'yellow']));
		expect(a.fill.split(';')).toEqual([LIGHT_FILL.blue, LIGHT_FILL.blue, LIGHT_FILL.yellow, LIGHT_FILL.yellow]);
		expect(sceneToSvg(buildScene(parseVisual('buoy:new_danger:night')), 'Boya')).toContain('attributeName="fill"');
	});
});
