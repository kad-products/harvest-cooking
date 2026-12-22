import crypto from 'node:crypto';
import { sql } from 'drizzle-orm';
import { index, integer, snakeCase, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { images } from './images';
import { users } from './users';

export const recipes = snakeCase.table(
	'recipes',
	{
		id: text()
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		authorId: text()
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		title: text().notNull(),
		description: text(),
		source: text(),
		servings: integer(),
		prepTime: integer(), // minutes
		cookTime: integer(), // minutes
		coverImageId: text().references(() => images.id),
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
		index('recipes_author_id_idx').on(table.authorId),
		uniqueIndex('recipes_source_unique').on(table.source).where(sql`"source" IS NOT NULL`),
	],
);
