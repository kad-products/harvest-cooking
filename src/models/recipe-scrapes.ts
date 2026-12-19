import crypto from 'node:crypto';
import { sql } from 'drizzle-orm';
import { index, integer, snakeCase, text } from 'drizzle-orm/sqlite-core';
import { recipes } from './recipes';
import { users } from './users';

export const recipeScrapeStatus = [
	'SCRAPED',
	'TRANSFORMED',
	'VALIDATED',
	'RECIPE_SAVED',
	'SECTIONS_SAVED',
	'COOKING_METHODS_SAVED',
	'INGREDIENTS_SAVED',
	'INSTRUCTIONS_SAVED',
	'COMPLETED',
	'FAILED',
] as const;

export const recipeScrapes = snakeCase.table(
	'recipe_scrapes',
	{
		id: text()
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		userId: text()
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		// Raw JSON is stored in R2 using the scrape ID as the object key
		bodySize: integer().notNull(), // bytes
		status: text({ enum: recipeScrapeStatus }).notNull().default('SCRAPED'),
		recipeId: text().references(() => recipes.id, { onDelete: 'set null' }),
		statusText: text(),
		createdAt: text().notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))`),
		createdBy: text()
			.notNull()
			.references(() => users.id),
		updatedAt: text(),
		updatedBy: text().references(() => users.id),
		deletedAt: text(),
		deletedBy: text().references(() => users.id),
	},
	table => [index('recipe_scrapes_user_id_idx').on(table.userId)],
);
