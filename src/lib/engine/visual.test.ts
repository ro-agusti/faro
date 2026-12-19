import { describe, expect, it } from 'vitest';
import { formatVisual, parseVisual, VisualCodeError } from './visual';

describe('parseVisual / formatVisual', () => {
	it.each([
		['vessel:trawling:bow:night', { kind: 'vessel', vessel: 'trawling', view: 'bow', time: 'night' }],
		['buoy:cardinal_n:day', { kind: 'buoy', buoy: 'cardinal_n', time: 'day' }],
		['light:Q(6)+LFl:15:white', { kind: 'light', rhythm: 'Q(6)+LFl', periodSec: 15, colors: ['white'] }],
		['light:Al:3:blue+yellow', { kind: 'light', rhythm: 'Al', periodSec: 3, colors: ['blue', 'yellow'] }],
		['sound:LSS', { kind: 'sound', pattern: 'LSS' }]
	])('%s', (code, spec) => {
		expect(parseVisual(code)).toEqual(spec);
		expect(formatVisual(parseVisual(code))).toBe(code);
	});

	it('ignores surrounding spaces (CSV cells)', () => {
		expect(parseVisual('  sound:S ')).toEqual({ kind: 'sound', pattern: 'S' });
	});

	it.each([
		['vessel:submarine:bow:night', 'buque desconocido'],
		['vessel:trawling:above:night', 'vista desconocido'],
		['vessel:trawling:bow', 'se esperaban 3 partes'],
		['buoy:cardinal_x:day', 'boya desconocido'],
		['light:Fl:abc:white', 'período inválido'],
		['light:Fl:5:purple', 'color desconocido'],
		['sound:SXS', 'solo admite S y L'],
		['light:Blink:5:white', 'no reconozco'],
		['light:Q(9):5:white', 'no entra'],
		['flag:H', 'tipo desconocido']
	])('rejects %s', (code, message) => {
		expect(() => parseVisual(code)).toThrow(VisualCodeError);
		expect(() => parseVisual(code)).toThrow(message);
	});
});
