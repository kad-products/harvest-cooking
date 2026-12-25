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

describe('actions conventions', () => {
	// utils.ts and webauthn.ts are non-entry utility files — 'use server' not required there
	const ACTION_SKIP = [...SKIP, 'utils.ts', 'webauthn.ts', 'index.ts'];
	const entryFiles = getFiles(ACTION_SKIP);
	const allFiles = getFiles(SKIP);

	it("every action entry file has 'use server'", () => {
		const bad = entryFiles.filter(p => !readFileSync(p, 'utf-8').includes("'use server'"));
		expect(
			bad.map(b => relative(SRC, b)),
			"Missing 'use server'",
		).toStrictEqual([]);
	});

	it('no action file uses export default', () => {
		const bad = allFiles.filter(p => /\bexport default\b/.test(readFileSync(p, 'utf-8')));
		expect(
			bad.map(b => relative(SRC, b)),
			'export default not allowed in actions (no barrel export)',
		).toStrictEqual([]);
	});

	it('no action file imports from @/db or @/models', () => {
		const bad = allFiles.filter(p => /from ['"]@\/(db|models)['"]/.test(readFileSync(p, 'utf-8')));
		expect(
			bad.map(b => relative(SRC, b)),
			'Direct db/models import not allowed in actions; use repositories',
		).toStrictEqual([]);
	});

	it('all actions export only underscore-prefixed "private" methods or serverAction-wrapped methods', () => {
		const allowedExceptions: Record<string, string[]> = {
			'auth.ts': ['startPasskeyLogin', 'finishPasskeyLogin'],
			'registration.ts': ['startPasskeyRegistration', 'finishPasskeyRegistration'],
		};
		const badEntries: Record<string, string>[] = [];
		allFiles.forEach(f => {
			const fileContents = readFileSync(f, 'utf-8');
			const relPath = relative(SRC, f);
			const exportedFunctionNames = [...fileContents.matchAll(/^export async function ([^_]\w*)/gm)].map(m => String(m[1]));
			const fileExceptions = allowedExceptions[relPath] || [];
			exportedFunctionNames.forEach(funcName => {
				if (fileExceptions.includes(funcName)) {
					return;
				}
				badEntries.push({
					relPath: relative(SRC, f),
					funcName,
				});
			});
		});
		expect(
			badEntries.map(e => `${e.relPath}:${e.funcName}`),
			'Non-private and non-serverAction wrapped method export found',
		).toStrictEqual([]);
	});

	it('all serverActions require auth', () => {
		// Actions that intentionally omit requireAuthentication (e.g. public-facing search)
		const exceptions = ['submit-recipe-search.ts', 'users.ts'];
		const bad = allFiles.filter(f => {
			if (exceptions.includes(relative(SRC, f))) return false;
			const fileContents = readFileSync(f, 'utf-8');
			const matches = [...fileContents.matchAll(/serverAction\(\[([\s\S]*?)\]\)/g)].map(m => String(m[1]));
			if (matches.length === 0) {
				return false;
			}
			return matches.some(m => !/requireAuthentication/.test(m));
		});
		expect(
			bad.map(b => relative(SRC, b)),
			'Action defined without auth interrupter included',
		).toStrictEqual([]);
	});

	it('all serverActions require at least one permission', () => {
		const bad = allFiles.filter(f => {
			const fileContents = readFileSync(f, 'utf-8');
			const matches = [...fileContents.matchAll(/serverAction\(\[([\s\S]*?)\]\)/g)].map(m => String(m[1]));
			if (matches.length === 0) {
				return false;
			}
			return matches.some(m => !/requirePermissions/.test(m));
		});
		expect(
			bad.map(b => relative(SRC, b)),
			'Action defined without permissions interrupter included',
		).toStrictEqual([]);
	});
});
