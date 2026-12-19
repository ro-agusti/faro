/**
 * Turns a VisualSpec into a Scene: a flat list of SVG primitives in a 200×140 box.
 * Pure data, so it is testable; svg.ts serializes it and the Svelte component shows it.
 */
import { BUOYS, type BodyShape, type Paint, type Topmark } from './buoys';
import { lightTimeline, type Segment } from './rhythm';
import { project, VESSELS, visibleLights, type DayShape } from './vessels';
import type { BuoyKind, LightColor, TimeOfDay, VesselKind, View, VisualSpec } from './visual';

export const WIDTH = 200;
export const HEIGHT = 140;

/** How lights look on screen (brighter than paint). */
export const LIGHT_FILL: Record<LightColor, string> = {
	white: '#fffbe8',
	red: '#ff3b30',
	green: '#30d158',
	yellow: '#ffd60a',
	blue: '#3d8bff'
};

export const PAINT_FILL: Record<Paint, string> = {
	red: '#c62828',
	green: '#2e7d32',
	black: '#1c1c1e',
	yellow: '#f2c200',
	white: '#f4f4f4',
	blue: '#1557c0'
};

const SKY = { day: '#dcebf5', night: '#07121f' };
const WATER = { day: '#4f7f9f', night: '#0c2236' };
const HULL = { day: '#3a4750', night: '#101b26' };
const WATERLINE = 105;
const CENTER = WIDTH / 2;

export type Point = [number, number];

export type Primitive =
	| { type: 'rect'; x: number; y: number; width: number; height: number; fill: string }
	| { type: 'polygon'; points: Point[]; fill: string; stroke?: string }
	| { type: 'circle'; cx: number; cy: number; r: number; fill: string }
	| { type: 'line'; from: Point; to: Point; stroke: string; width: number }
	/** A light: glows, and blinks when it has a timeline. */
	| { type: 'light'; cx: number; cy: number; r: number; color: LightColor; timeline?: Segment[] };

export interface Scene {
	time: TimeOfDay;
	primitives: Primitive[];
}

// ---------- shared pieces ----------

function background(time: TimeOfDay): Primitive[] {
	return [
		{ type: 'rect', x: 0, y: 0, width: WIDTH, height: HEIGHT, fill: SKY[time] },
		{ type: 'rect', x: 0, y: WATERLINE, width: WIDTH, height: HEIGHT - WATERLINE, fill: WATER[time] }
	];
}

/** A stack of day shapes or topmarks, drawn downward from `top`. */
function shapeStack(shapes: DayShape[], cx: number, top: number, size: number, fill: string): Primitive[] {
	const step = size * 1.5;
	return shapes.map((s, i) => dayShape(s, cx, top + i * step + size / 2, size, fill));
}

function dayShape(shape: DayShape, cx: number, cy: number, size: number, fill: string): Primitive {
	const h = size / 2;
	switch (shape) {
		case 'ball':
			return { type: 'circle', cx, cy, r: h, fill };
		case 'cone_up':
			return { type: 'polygon', points: [[cx - h, cy + h], [cx + h, cy + h], [cx, cy - h]], fill };
		case 'cone_down':
			return { type: 'polygon', points: [[cx - h, cy - h], [cx + h, cy - h], [cx, cy + h]], fill };
		case 'diamond':
			return { type: 'polygon', points: [[cx, cy - h], [cx + h * 0.7, cy], [cx, cy + h], [cx - h * 0.7, cy]], fill };
		case 'cylinder':
			return { type: 'rect', x: cx - h * 0.7, y: cy - h, width: h * 1.4, height: size, fill };
	}
}

// ---------- vessels ----------

type ToScreen = (sx: number, h: number) => Point;

/**
 * Maps vessel coordinates (sx -1..1, height 0..1) to the box. Towing vessels are drawn smaller
 * and shifted toward the bow so the tow fits behind them.
 */
function frame(kind: VesselKind, view: View): ToScreen {
	const tow = VESSELS[kind].tow && (view === 'port' || view === 'starboard');
	const scale = tow ? 50 : 70;
	const cx = CENTER + (tow ? 25 * project(view, 1, 0) : 0);
	return (sx, h) => [cx + sx * scale, WATERLINE - 8 - h * scale];
}

function hullOutline(view: View, hull: 'ship' | 'sail' | 'small' | 'hovercraft', toScreen: ToScreen): Point[] {
	const len = hull === 'small' ? 0.7 : 1;
	if (view === 'bow' || view === 'stern') {
		const w = hull === 'small' ? 0.2 : 0.35;
		return [[-w, 0.02], [w, 0.02], [w * 0.6, -0.12], [-w * 0.6, -0.12]].map(([y, h]) => toScreen(project(view, 0, y), h));
	}
	// side view: [x along hull, height]
	const side: Point[] = [[-len, 0.04], [len, 0.08], [len * 0.8, -0.12], [-len * 0.95, -0.12]];
	return side.map(([x, h]) => toScreen(project(view, x, 0), h));
}

function vesselDay(kind: VesselKind, view: View): Primitive[] {
	const def = VESSELS[kind];
	const toScreen = frame(kind, view);
	const out: Primitive[] = [];
	const mastX = project(view, 0.3, 0);
	const [mx, mBase] = toScreen(mastX, 0.02);
	const [, mTop] = toScreen(mastX, 1.05);

	if (def.tow && (view === 'port' || view === 'starboard')) {
		const [bx, by] = toScreen(project(view, -1.6, 0), 0);
		out.push({ type: 'line', from: toScreen(project(view, -1, 0), 0.02), to: [bx, by], stroke: HULL.day, width: 1 });
		out.push({ type: 'rect', x: bx - 12, y: by - 3, width: 24, height: 9, fill: HULL.day });
	}
	if (def.hull === 'sail' && (view === 'port' || view === 'starboard')) {
		out.push({ type: 'polygon', points: [toScreen(mastX, 1), toScreen(mastX, 0.1), toScreen(project(view, -0.6, 0), 0.1)], fill: '#f7f7f2', stroke: '#9aa5ad' });
	}
	out.push({ type: 'line', from: [mx, mBase], to: [mx, mTop], stroke: HULL.day, width: 2 });
	out.push({ type: 'polygon', points: hullOutline(view, def.hull, toScreen), fill: HULL.day });
	out.push(...shapeStack(def.shapes, mx, mTop + 2, 12, PAINT_FILL.black));
	return out;
}

const HOVERCRAFT_FLASH = lightTimeline('VQ', 1, ['yellow']);

function vesselNight(kind: VesselKind, view: View): Primitive[] {
	const toScreen = frame(kind, view);
	return [
		{ type: 'polygon', points: hullOutline(view, VESSELS[kind].hull, toScreen), fill: HULL.night },
		...visibleLights(kind, view).map((l): Primitive => {
			const [cx, cy] = toScreen(l.sx, l.h);
			return { type: 'light', cx, cy, r: 3.5, color: l.color, ...(l.flashing ? { timeline: HOVERCRAFT_FLASH } : {}) };
		})
	];
}

// ---------- buoys ----------

const BODY = { base: WATERLINE + 4, height: 46 };

/** Half-width of the body at t (0 = waterline, 1 = top). */
function profile(shape: BodyShape, t: number): number {
	switch (shape) {
		case 'can':
			return 18;
		case 'cone':
			return 22 * (1 - t);
		case 'pillar':
			return 20 - 10 * t;
		case 'sphere':
			return 22 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2));
	}
}

function bodyHeight(shape: BodyShape) {
	return shape === 'sphere' ? 40 : BODY.height;
}

/** Polygon of the body between heights t0..t1 and across fractions u0..u1 (-1 left, 1 right). */
function bodySlice(shape: BodyShape, t0: number, t1: number, u0 = -1, u1 = 1): Point[] {
	const steps = 8;
	const y = (t: number) => BODY.base - t * bodyHeight(shape);
	const left: Point[] = [];
	const right: Point[] = [];
	for (let i = 0; i <= steps; i++) {
		const t = t0 + ((t1 - t0) * i) / steps;
		const w = profile(shape, t);
		left.push([CENTER + u0 * w, y(t)]);
		right.push([CENTER + u1 * w, y(t)]);
	}
	return [...left, ...right.reverse()];
}

function buoyBody(kind: BuoyKind, fillOf: (p: Paint) => string): Primitive[] {
	const def = BUOYS[kind];
	const n = def.paint.length;
	return def.paint.map((p, i): Primitive => {
		const points = def.stripes
			? bodySlice(def.shape, 0, 1, -1 + (2 * i) / n, -1 + (2 * (i + 1)) / n)
			: bodySlice(def.shape, 1 - (i + 1) / n, 1 - i / n); // paint lists top first
		return { type: 'polygon', points, fill: fillOf(p) };
	});
}

function topmark(mark: Topmark, cx: number, top: number, fill: string): Primitive[] {
	const s = 11;
	switch (mark) {
		case 'can':
			return shapeStack(['cylinder'], cx, top, s, fill);
		case 'cone_up':
			return shapeStack(['cone_up'], cx, top, s, fill);
		case 'cones_up':
			return shapeStack(['cone_up', 'cone_up'], cx, top, s, fill);
		case 'cones_down':
			return shapeStack(['cone_down', 'cone_down'], cx, top, s, fill);
		case 'cones_apart':
			return shapeStack(['cone_up', 'cone_down'], cx, top, s, fill);
		case 'cones_together':
			return shapeStack(['cone_down', 'cone_up'], cx, top, s, fill);
		case 'two_balls':
			return shapeStack(['ball', 'ball'], cx, top, s, fill);
		case 'ball':
			return shapeStack(['ball'], cx, top, s, fill);
		case 'x':
			return [
				{ type: 'line', from: [cx - 6, top], to: [cx + 6, top + 12], stroke: fill, width: 3 },
				{ type: 'line', from: [cx + 6, top], to: [cx - 6, top + 12], stroke: fill, width: 3 }
			];
		case 'cross':
			return [
				{ type: 'line', from: [cx, top], to: [cx, top + 14], stroke: fill, width: 3 },
				{ type: 'line', from: [cx - 6, top + 7], to: [cx + 6, top + 7], stroke: fill, width: 3 }
			];
	}
}

function buoyPrimitives(kind: BuoyKind, time: TimeOfDay): Primitive[] {
	const def = BUOYS[kind];
	const bodyTop = BODY.base - bodyHeight(def.shape);
	const markTop = bodyTop - 34;
	const poleColor = time === 'day' ? PAINT_FILL.black : HULL.night;
	const out: Primitive[] = [{ type: 'line', from: [CENTER, bodyTop], to: [CENTER, markTop], stroke: poleColor, width: 2 }];
	if (time === 'day') {
		out.push(...buoyBody(kind, (p) => PAINT_FILL[p]));
		out.push(...topmark(def.topmark, CENTER, markTop, PAINT_FILL[def.topmarkPaint]));
	} else {
		out.push(...buoyBody(kind, () => HULL.night));
		out.push(lightPrimitive(def.light.rhythm, def.light.periodSec, def.light.colors, CENTER, markTop - 4, 4));
	}
	return out;
}

// ---------- lights ----------

function lightPrimitive(rhythm: string, periodSec: number, colors: LightColor[], cx: number, cy: number, r: number): Primitive {
	return { type: 'light', cx, cy, r, color: colors[0], timeline: lightTimeline(rhythm, periodSec, colors) };
}

// ---------- entry point ----------

export function buildScene(spec: VisualSpec): Scene {
	switch (spec.kind) {
		case 'vessel':
			return {
				time: spec.time,
				primitives: [
					...background(spec.time),
					...(spec.time === 'day' ? vesselDay(spec.vessel, spec.view) : vesselNight(spec.vessel, spec.view))
				]
			};
		case 'buoy':
			return { time: spec.time, primitives: [...background(spec.time), ...buoyPrimitives(spec.buoy, spec.time)] };
		case 'light':
			return {
				time: 'night',
				primitives: [...background('night'), lightPrimitive(spec.rhythm, spec.periodSec, spec.colors, CENTER, 60, 8)]
			};
		case 'sound':
			throw new Error('Los sonidos no tienen escena: usá soundSchedule y playSound');
	}
}
