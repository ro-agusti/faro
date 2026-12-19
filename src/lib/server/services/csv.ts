/**
 * Minimal CSV reader (RFC 4180): quoted fields, "" escapes, newlines inside quotes, CRLF.
 * Detects the delimiter (Excel in Spanish saves with ";") and decodes UTF-8, falling back to Windows-1252.
 */

export interface CsvRecord {
	/** Line where the record starts (1 = header), for error messages. */
	line: number;
	cells: string[];
}

export class CsvError extends Error {}

/** Bytes → text. Excel "CSV" (not "CSV UTF-8") saves in Windows-1252. */
export function decodeCsv(bytes: ArrayBuffer | Uint8Array): string {
	const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
	let text: string;
	try {
		text = new TextDecoder('utf-8', { fatal: true }).decode(data);
	} catch {
		try {
			text = new TextDecoder('windows-1252').decode(data);
		} catch {
			throw new CsvError('No pude leer el archivo: guardalo como "CSV UTF-8" y volvé a subirlo.');
		}
	}
	return text.replace(/^﻿/, '');
}

/** "," or ";", whichever appears more in the first line outside quotes. */
export function detectDelimiter(text: string): ',' | ';' {
	let commas = 0;
	let semicolons = 0;
	let quoted = false;
	for (const ch of text) {
		if (ch === '"') quoted = !quoted;
		else if (!quoted && (ch === '\n' || ch === '\r')) break;
		else if (!quoted && ch === ',') commas++;
		else if (!quoted && ch === ';') semicolons++;
	}
	return semicolons > commas ? ';' : ',';
}

export function parseCsv(text: string, delimiter = detectDelimiter(text)): CsvRecord[] {
	const records: CsvRecord[] = [];
	let cells: string[] = [];
	let field = '';
	let quoted = false;
	let line = 1;
	let start = 1;
	let i = 0;

	const endField = () => {
		cells.push(field);
		field = '';
	};
	const endRecord = () => {
		endField();
		// skip blank lines (one empty cell)
		if (!(cells.length === 1 && cells[0].trim() === '')) records.push({ line: start, cells });
		cells = [];
	};

	while (i < text.length) {
		const ch = text[i];
		if (quoted) {
			if (ch === '"' && text[i + 1] === '"') {
				field += '"';
				i += 2;
				continue;
			}
			if (ch === '"') quoted = false;
			else if (ch === '\r' && text[i + 1] === '\n') {
				i++;
				continue;
			} else {
				if (ch === '\n') line++;
				field += ch;
			}
			i++;
			continue;
		}
		if (ch === '"' && field === '') quoted = true;
		else if (ch === delimiter) endField();
		else if (ch === '\r' || ch === '\n') {
			if (ch === '\r' && text[i + 1] === '\n') i++;
			endRecord();
			line++;
			start = line;
		} else field += ch;
		i++;
	}
	if (quoted) throw new CsvError(`Hay comillas sin cerrar desde la línea ${start}.`);
	if (field !== '' || cells.length) endRecord();
	return records;
}
