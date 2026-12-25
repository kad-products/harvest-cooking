import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(import.meta.dirname, '..');

function getFiles(exclude: string[] = []): string[] {
	return (readdirSync(join(import.meta.dirname, '..'), { recursive: true, withFileTypes: true }) as import('fs').Dirent[])
		.filter(e => e.isFile() && /\.tsx?$/.test(e.name))
		.map(e => join(e.parentPath, e.name))
		.filter(p => !exclude.some(ex => p.includes(ex)));
}

const SKIP = ['__tests__', 'readme.md'];

describe('middleware', () => {
	const files = getFiles(SKIP);

	it('every middleware file has a default export', () => {
		const bad = files.filter(p => !/\bexport default\b/.test(readFileSync(p, 'utf-8')));
		expect(
			bad.map(b => relative(SRC, b)),
			'Middleware files must use default export',
		).toHaveLength(0);
	});
});
