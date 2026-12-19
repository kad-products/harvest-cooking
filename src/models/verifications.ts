import crypto from 'node:crypto';
import { sql } from 'drizzle-orm';
import { check, index, snakeCase, text } from 'drizzle-orm/sqlite-core';
import { ingredientSeasons } from './ingredient-seasons';
import { ingredients } from './ingredients';
import { users } from './users';

export const verifications = snakeCase.table(
	'verifications',
	{
		id: text()
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		ingredientId: text().references(() => ingredients.id, { onDelete: 'cascade' }),
		ingredientSeasonId: text().references(() => ingredientSeasons.id, { onDelete: 'cascade' }),
		createdAt: text().notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))`),
		createdBy: text()
			.notNull()
			.references(() => users.id),
		updatedAt: text(),
		updatedBy: text().references(() => users.id),
		deletedAt: text(),
		deletedBy: text().references(() => users.id),
	},
	table => [
		index('verifications_ingredient_id_idx').on(table.ingredientId),
		index('verifications_ingredient_season_id_idx').on(table.ingredientSeasonId),
		check(
			'verifications_ingredient_or_season_required',
			sql`${table.ingredientId} IS NOT NULL OR ${table.ingredientSeasonId} IS NOT NULL`,
		),
	],
);
