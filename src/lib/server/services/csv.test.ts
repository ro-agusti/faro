import { describe, expect, it } from 'vitest';
import { CsvError, decodeCsv, detectDelimiter, parseCsv } from './csv';

const cells = (text: string) => parseCsv(text).map((r) => r.cells);

describe('parseCsv', () => {
	it('reads quoted fields, escaped quotes, commas and newlines inside quotes', () => {
		expect(cells('a,b,c\r\n"x, y","dijo ""hola""","línea 1\r\nlínea 2"\r\n')).toEqual([
			['a', 'b', 'c'],
			['x, y', 'dijo "hola"', 'línea 1\nlínea 2']
		]);
	});

	it('keeps empty cells and skips blank lines', () => {
		expect(cells('a,b,c\n\n1,,3\n\n')).toEqual([['a', 'b', 'c'], ['1', '', '3']]);
	});

	it('reports the line where each record starts', () => {
		expect(parseCsv('h\n"multi\nline"\nlast').map((r) => r.line)).toEqual([1, 2, 4]);
	});

	it('handles a last line without newline', () => {
		expect(cells('a,b\n1,2')).toEqual([['a', 'b'], ['1', '2']]);
	});

	it('fails on an unclosed quote', () => {
		expect(() => parseCsv('a\n"abierta\n')).toThrow(CsvError);
	});

	it('detects ";" (Excel in Spanish) and parses with it', () => {
		expect(detectDelimiter('codigo;pregunta;tema\n1;"a, b";c')).toBe(';');
		expect(detectDelimiter('"a;b",c,d')).toBe(',');
		expect(cells('codigo;pregunta\n1;"Hola, ¿qué tal?"')).toEqual([['codigo', 'pregunta'], ['1', 'Hola, ¿qué tal?']]);
	});
});

describe('decodeCsv', () => {
	it('strips the UTF-8 BOM', () => {
		expect(decodeCsv(new TextEncoder().encode('﻿codigo'))).toBe('codigo');
	});

	it('falls back to Windows-1252 (Excel "CSV")', () => {
		const latin1 = new Uint8Array([0x53, 0x65, 0xf1, 0x61, 0x6c]); // "Señal"
		expect(decodeCsv(latin1)).toBe('Señal');
	});
});
