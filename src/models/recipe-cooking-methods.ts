import crypto from 'node:crypto';
import { sql } from 'drizzle-orm';
import { index, integer, snakeCase, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { recipeSections } from './recipe-sections';
import { users } from './users';

export const recipeCookingMethods = snakeCase.table(
	'recipe_cooking_methods',
	{
		id: text()
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		recipeSectionId: text()
			.notNull()
			.references(() => recipeSections.id, { onDelete: 'cascade' }),
		name: text().notNull(),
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
		index('recipe_cooking_methods_section_id_idx').on(table.recipeSectionId),
		index('recipe_cooking_methods_section_id_name_idx').on(table.recipeSectionId, table.name),
		uniqueIndex('recipe_cooking_methods_recipe_section_id_name_unique')
			.on(table.recipeSectionId, table.name)
			.where(sql`"deleted_at" IS NULL`),
		index('recipe_cooking_methods_section_id_order_idx').on(table.recipeSectionId, table.order),
		uniqueIndex('recipe_cooking_methods_recipe_section_id_order_unique')
			.on(table.recipeSectionId, table.order)
			.where(sql`"deleted_at" IS NULL`),
	],
);
