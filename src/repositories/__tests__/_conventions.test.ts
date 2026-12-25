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

describe('repositories', () => {
	const files = getFiles([...SKIP, 'index.ts']);

	it("no repository file has 'use server'", () => {
		const bad = files.filter(p => readFileSync(p, 'utf-8').includes("'use server'"));
		expect(
			bad.map(b => relative(SRC, b)),
			"'use server' not allowed in repositories",
		).toHaveLength(0);
	});

	it('no repository file uses export default', () => {
		const bad = files.filter(p => /\bexport default\b/.test(readFileSync(p, 'utf-8')));
		expect(
			bad.map(b => relative(SRC, b)),
			'export default not allowed in repositories; use named exports',
		).toHaveLength(0);
	});
});
