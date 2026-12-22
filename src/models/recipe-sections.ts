import crypto from 'node:crypto';
import { sql } from 'drizzle-orm';
import { index, integer, snakeCase, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { recipes } from './recipes';
import { users } from './users';

export const recipeSections = snakeCase.table(
	'recipe_sections',
	{
		id: text()
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		recipeId: text()
			.notNull()
			.references(() => recipes.id, { onDelete: 'cascade' }),
		title: text(), // nullable for simple recipes
		order: integer().notNull(),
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
		index('recipe_sections_recipe_id_idx').on(table.recipeId),
		index('recipe_sections_recipe_id_order_idx').on(table.recipeId, table.order),
		uniqueIndex('recipe_sections_recipe_id_order_unique').on(table.recipeId, table.order).where(sql`"deleted_at" IS NULL`),
	],
);
