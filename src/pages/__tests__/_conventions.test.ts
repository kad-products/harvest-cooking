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

describe('pages', () => {
	const files = getFiles(SKIP);

	it('no page file imports requestInfo as a value', () => {
		// Pages must receive request info via function parameter, not the rwsdk global
		const bad = files.filter(p => /^import(?!\s+type)\s*\{[^}]*\brequestInfo\b/m.test(readFileSync(p, 'utf-8')));
		expect(
			bad.map(b => relative(SRC, b)),
			'requestInfo global must not be imported; destructure from function parameter instead',
		).toHaveLength(0);
	});

	it('no page file imports from @/db or @/models', () => {
		const bad = files.filter(p => /from ['"]@\/(db|models)['"]/.test(readFileSync(p, 'utf-8')));
		expect(
			bad.map(b => relative(SRC, b)),
			'Direct db/models import not allowed in pages; use repositories',
		).toHaveLength(0);
	});

	it('all page routes files export a named document-type map, not a bare array', () => {
		const allowedKeys = new Set(['app', 'admin', 'noJS']);
		const routeFiles = files.filter(p => p.endsWith('routes.ts'));
		const bad: string[] = [];
		for (const p of routeFiles) {
			const content = readFileSync(p, 'utf-8');
			const relPath = relative(SRC, p);
			if (!/^export default \{/m.test(content)) {
				bad.push(`${relPath} — must use export default { docType: [...] }, not a bare array or single handler`);
				continue;
			}
			// Top-level keys of the export default object are at exactly one tab of indentation
			const keys = [...content.matchAll(/^\t(\w+):/gm)].map(m => m[1]);
			for (const key of keys) {
				if (!allowedKeys.has(key)) {
					bad.push(`${relPath} — invalid document type key '${key}'; must be one of: ${[...allowedKeys].join(', ')}`);
				}
			}
		}
		expect(bad, 'routes.ts must use export default { docType: [...] } with keys from: app, admin, noJS').toHaveLength(0);
	});

	it('all page component files export a default function named after their path', () => {
		// Rule: Pages__<path> where directories become __ and hyphens become _
		// e.g. src/pages/admin/users/not-found.tsx → Pages__admin__users__not_found
		const pageFiles = files.filter(p => p.endsWith('.tsx'));
		const bad: string[] = [];
		for (const p of pageFiles) {
			const relPath = relative(SRC, p); // e.g. "pages/admin/users/not-found.tsx"
			const pathPart = relPath.replace(/^pages\//, '').replace(/\.tsx$/, '');
			const expectedName = `Pages__${pathPart.replace(/-/g, '_').replace(/\//g, '__')}`;
			const content = readFileSync(p, 'utf-8');
			const match = content.match(/^export default (?:async )?function (\w+)/m);
			if (!match) {
				bad.push(`${relPath} — no "export default [async] function <name>" found`);
				continue;
			}
			if (match[1] !== expectedName) {
				bad.push(`${relPath} — function is named "${match[1]}", expected "${expectedName}"`);
			}
		}
		expect(
			bad,
			`Page component function names must follow Pages__<path> convention (directories → __, hyphens → _)`,
		).toStrictEqual([]);
	});

	it('all route() calls in page routes files use an array of handlers', () => {
		const routeFiles = files.filter(p => p.endsWith('routes.ts'));
		// Explicit opt-in exceptions for truly public routes — add new public routes here.
		const allowedExceptions: Record<string, Record<string, { auth?: boolean; perms?: boolean }>> = {
			'recipes/routes.ts': {
				'/': { auth: true },
				'/:recipeId': { auth: true },
				'/:recipeId/print': { auth: true },
			},
			'seasons/routes.ts': {
				'/': { auth: true },
				'/:seasonId': { auth: true },
			},
			'auth/routes.ts': {
				'/login': { auth: true },
				'/logout': { auth: true, perms: true },
				'/identify': { auth: true },
			},
			'admin/routes.ts': {
				'*': { auth: true, perms: true },
			},
			'users/routes.ts': {
				'/register': { auth: true },
			},
		};
		const bad: string[] = [];
		for (const p of routeFiles) {
			const content = readFileSync(p, 'utf-8');
			const relPath = relative(SRC, p);
			const fileExceptions = allowedExceptions[relPath] ?? {};

			[...content.matchAll(/\broute\((['"][^'"]*['"]),(?!\s*\[)/g)].forEach(m => {
				const ex = fileExceptions[m[1].slice(1, -1)] ?? {};
				if (!ex.auth || !ex.perms) {
					bad.push(`${relPath}: route(${m[1]}) — missing handler array`);
				}
			});

			[...content.matchAll(/\broute\((['"][^'"]*['"]),\s*\[([\s\S]*?)\]/g)].forEach(m => {
				const ex = fileExceptions[m[1].slice(1, -1)] ?? {};
				if (!m[2].includes('requireAuthentication') && !ex.auth) {
					bad.push(`${relPath}: route(${m[1]}) — missing requireAuthentication`);
				}
				if (!m[2].includes('requirePermissions(') && !ex.perms) {
					bad.push(`${relPath}: route(${m[1]}) — missing requirePermissions`);
				}
			});
		}
		expect(bad, 'All route() calls must include requireAuthentication and requirePermissions').toStrictEqual([]);
	});
});
