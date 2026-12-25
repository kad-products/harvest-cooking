import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(import.meta.dirname, '..');

function getFiles(dir: string, exclude: string[] = []): string[] {
	const abs = join(SRC, dir);
	return (readdirSync(abs, { recursive: true, withFileTypes: true }) as import('fs').Dirent[])
		.filter(e => e.isFile() && /\.tsx?$/.test(e.name))
		.map(e => join(e.parentPath, e.name))
		.filter(p => !exclude.some(ex => p.includes(ex)));
}

function read(p: string): string {
	return readFileSync(p, 'utf-8');
}

function rel(p: string): string {
	return relative(SRC, p);
}

const SKIP = ['__tests__', 'readme.md'];

// ─── Components ───────────────────────────────────────────────────────────────

describe('components', () => {
	const files = getFiles('components', SKIP);

	it('no component file imports from @/repositories', () => {
		const bad = files.filter(p => /from ['"]@\/repositories['"/]/.test(read(p)));
		expect(bad.map(rel), 'Repository imports not allowed in components; pass data as props').toHaveLength(0);
	});

	it('no component file imports from @/db or @/models', () => {
		const bad = files.filter(p => /from ['"]@\/(db|models)['"]/.test(read(p)));
		expect(bad.map(rel), 'Direct db/models import not allowed in components').toHaveLength(0);
	});

	it('no design-system component imports from the @/components/design-system barrel', () => {
		const designSystemFiles = getFiles('components/design-system', SKIP);
		const bad = designSystemFiles.filter(p => /from ['"]@\/components\/design-system['"]/.test(read(p)));
		expect(
			bad.map(rel),
			'Design system components must use relative imports, not the barrel (causes circular dependencies)',
		).toHaveLength(0);
	});
});

// ─── Schemas ──────────────────────────────────────────────────────────────────

describe('schemas', () => {
	const files = getFiles('schemas', [...SKIP, 'index.ts', 'utils.ts']);

	it('no schema file imports from @/db or @/models', () => {
		const bad = files.filter(p => /from ['"]@\/(db|models)['"]/.test(read(p)));
		expect(bad.map(rel), 'Direct db/models import not allowed in schemas').toHaveLength(0);
	});
});

// ─── Interrupters ─────────────────────────────────────────────────────────────

describe('interrupters', () => {
	const files = getFiles('interrupters', [...SKIP, 'index.ts']);

	it('no interrupter file uses export default', () => {
		const bad = files.filter(p => /\bexport default\b/.test(read(p)));
		expect(bad.map(rel), 'export default not allowed in interrupters; use named exports re-exported via index.ts').toHaveLength(
			0,
		);
	});
});

// ─── API handlers ─────────────────────────────────────────────────────────────

describe('api', () => {
	// routes.ts is a route config file, utils.ts is a utility — neither are handler entry points
	const files = getFiles('api', [...SKIP, 'routes.ts', 'utils.ts']);

	it("no API handler file has 'use server'", () => {
		const bad = files.filter(p => read(p).includes("'use server'"));
		expect(bad.map(rel), "'use server' not allowed in API handlers").toHaveLength(0);
	});

	it('all non-default exports are _-prefixed private methods', () => {
		const invalidExports: string[] = [];
		files.forEach(f => {
			const fileContents = read(f);
			const relPath = rel(f);
			const nonDefaultExportLines = [...fileContents.matchAll(/^export(?! default).+$/gm)].map(match => match[0]);
			nonDefaultExportLines.forEach(exportLine => {
				if (!exportLine.startsWith('export async function _')) {
					invalidExports.push(`${relPath}:${exportLine}`);
				}
			});
		});
		expect(invalidExports, 'Invalid exports from APIs').toHaveLength(0);
	});

	it('all default exports from APIs are a map of HTTP method handlers paired with chains that include auth/perms', () => {
		const allowedVerbs = ['post', 'get'];
		// true in this map means "yes this has an exception"
		const allowedExceptions: Record<string, Record<string, Record<string, boolean>>> = {
			'api/images.ts': {
				get: {
					auth: true,
					perms: true,
				},
			},
		};
		const disallowedVerbs: string[] = [];
		const missingAuth: string[] = [];
		const missingPerms: string[] = [];
		files.forEach(f => {
			const fileContents = read(f);
			const relPath = rel(f);
			const exportedFunctionNames = [...fileContents.matchAll(/^export default \{[\s\S]*?\}/gm)].map(match => match[0]);
			const fileExceptions = allowedExceptions[relPath] || {};
			exportedFunctionNames.forEach(funcBlock => {
				const methods = funcBlock.split('\n').slice(1, -1);
				methods.forEach(method => {
					const [verb, handlerArray] = method.trim().split(/:(.*)/s);
					if (!allowedVerbs.includes(verb)) {
						disallowedVerbs.push(`${relPath}:${verb}:${handlerArray}`);
					}
					if (!handlerArray.includes('requireAuthentication')) {
						if (!fileExceptions[verb].auth) {
							missingAuth.push(`${relPath}:${verb}:${handlerArray}`);
						}
					}
					if (!handlerArray.includes('requirePermissions')) {
						if (!fileExceptions[verb].perms) {
							missingPerms.push(`${relPath}:${verb}:${handlerArray}`);
						}
					}
				});
			});
		});
		expect(disallowedVerbs, 'APIs with invalid verbs in default export').toHaveLength(0);
		expect(missingAuth, 'APIs with missing auth interrupter').toHaveLength(0);
		expect(missingPerms, 'APIs with missing perms interrupter').toHaveLength(0);
	});
});

// ─── Steps ────────────────────────────────────────────────────────────────────

describe('steps', () => {
	const files = getFiles('steps', [...SKIP, 'index.ts']);

	it('no step file imports from @/db or @/models', () => {
		const bad = files.filter(p => /from ['"]@\/(db|models)['"]/.test(read(p)));
		expect(bad.map(rel), 'Direct db/models import not allowed in steps; use repositories').toHaveLength(0);
	});
});

// ─── Worker ───────────────────────────────────────────────────────────────────

describe('worker', () => {
	it('only route() calls are for root and NotFound', () => {
		const content = read(join(SRC, 'worker.tsx'));
		const routes = [...content.matchAll(/\broute\('([^']+)'/g)].map(m => m[1]);
		expect(routes.sort(), 'Unexpected route() calls in worker.tsx — use prefix() for all other routes').toEqual(['*', '/']);
	});

	it('all page imports come from routes files except root and NotFound', () => {
		const content = read(join(SRC, 'worker.tsx'));
		const allowedExceptions = ['root', 'not-found'];
		const bad = [...content.matchAll(/from ['"]@\/pages\/([^'"]+)['"]/g)]
			.map(m => m[1])
			.filter(p => !p.endsWith('/routes') && !allowedExceptions.includes(p));
		expect(bad, 'Page imports in worker.tsx must come from */routes files').toHaveLength(0);
	});
});

// ─── Barrel exports ───────────────────────────────────────────────────────────

describe('barrel exports', () => {
	it('src/actions has no index.ts (barrel exports break the SSR build)', () => {
		expect(existsSync(join(SRC, 'actions/index.ts'))).toBe(false);
	});

	it.each(['repositories', 'schemas', 'steps', 'interrupters', 'analytics'])('src/%s has an index.ts barrel file', dir => {
		expect(existsSync(join(SRC, `${dir}/index.ts`))).toBe(true);
	});

	const allSource = getFiles('.', SKIP);

	it('no source file uses a @/repositories sub-path import', () => {
		const bad = allSource.filter(p => /from ['"]@\/repositories\//.test(read(p)));
		expect(bad.map(rel), 'Import from @/repositories barrel, not sub-paths').toHaveLength(0);
	});

	it('no source file uses a @/schemas sub-path import', () => {
		const bad = allSource.filter(p => /from ['"]@\/schemas\//.test(read(p)));
		expect(bad.map(rel), 'Import from @/schemas barrel, not sub-paths').toHaveLength(0);
	});

	it('no source file uses a @/steps sub-path import', () => {
		const bad = allSource.filter(p => /from ['"]@\/steps\//.test(read(p)));
		expect(bad.map(rel), 'Import from @/steps barrel, not sub-paths').toHaveLength(0);
	});

	it('no source file uses a @/interrupters sub-path import', () => {
		const bad = allSource.filter(p => /from ['"]@\/interrupters\//.test(read(p)));
		expect(bad.map(rel), 'Import from @/interrupters barrel, not sub-paths').toHaveLength(0);
	});

	it('no source file uses a @/analytics sub-path import', () => {
		const bad = allSource.filter(p => /from ['"]@\/analytics\//.test(read(p)));
		expect(bad.map(rel), 'Import from @/analytics barrel, not sub-paths').toHaveLength(0);
	});

	it('no source file uses a @/components/design-system sub-path import', () => {
		const bad = allSource.filter(p => /from ['"]@\/components\/design-system\//.test(read(p)));
		expect(bad.map(rel), 'Import from @/components/design-system barrel, not sub-paths').toHaveLength(0);
	});
});
