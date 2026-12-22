import crypto from 'node:crypto';
import { sql } from 'drizzle-orm';
import { index, snakeCase, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { ingredients } from './ingredients';
import { seasons } from './seasons';
import { users } from './users';

export const seasonalIngredients = snakeCase.table(
	'seasonal_ingredients',
	{
		id: text()
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		ingredientId: text()
			.notNull()
			.references(() => ingredients.id, { onDelete: 'cascade' }),
		seasonId: text()
			.notNull()
			.references(() => seasons.id, { onDelete: 'cascade' }),
		notes: text(),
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
		index('seasonal_ingredients_ingredient_id_idx').on(table.ingredientId),
		index('seasonal_ingredients_season_id_idx').on(table.seasonId),
		uniqueIndex('seasonal_ingredients_ingredient_season_unique').on(table.ingredientId, table.seasonId),
	],
);
