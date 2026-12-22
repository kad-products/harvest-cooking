import fs from 'node:fs';
import path from 'node:path';
import { cloudflareTest } from '@cloudflare/vitest-pool-workers';
import { defineConfig } from 'vitest/config';

// Drizzle v1 changed from flat SQL files (0000_name.sql) to per-migration
// directories (20261219.../migration.sql). readD1Migrations only handles the
// flat layout, so we walk subdirectories instead.
async function readDrizzleV1Migrations(migrationsPath: string): Promise<{ name: string; queries: string[] }[]> {
	const { unstable_splitSqlQuery } = await import('wrangler');
	const dirs = fs
		.readdirSync(migrationsPath, { withFileTypes: true })
		.filter(e => e.isDirectory())
		.sort((a, b) => a.name.localeCompare(b.name));
	return dirs.map(dir => ({
		name: dir.name,
		queries: unstable_splitSqlQuery(fs.readFileSync(path.join(migrationsPath, dir.name, 'migration.sql'), 'utf8')),
	}));
}

export default defineConfig(async () => {
	const migrations = await readDrizzleV1Migrations(path.join(import.meta.dirname, 'drizzle'));
	return {
		plugins: [
			cloudflareTest({
				// Use a minimal test-only wrangler config (only D1 binding, no DOs/R2/assets).
				// The full wrangler.jsonc includes Durable Objects with new_sqlite_classes and
				// R2 buckets — those cause Miniflare to hold open WebSocket servers that prevent
				// the Node.js process from exiting after tests complete.
				wrangler: { configPath: './tests/wrangler.test.jsonc' },
				miniflare: {
					// Pass migrations so setup.workers.ts can call applyD1Migrations
					bindings: { TEST_MIGRATIONS: migrations },
				},
			}),
		],
		test: {
			include: ['src/**/*.integration.test.ts'],
			setupFiles: ['./tests/setup.workers.ts'],
		},
		resolve: {
			alias: {
				'@': path.resolve(import.meta.dirname, 'src'),
			},
		},
	};
});
