import crypto from 'node:crypto';
import { sql } from 'drizzle-orm';
import { index, integer, real, snakeCase, text } from 'drizzle-orm/sqlite-core';
import { ingredientUnits } from './ingredient-units';
import { ingredients } from './ingredients';
import { recipeSections } from './recipe-sections';
import { users } from './users';

export const recipeIngredients = snakeCase.table(
	'recipe_ingredients',
	{
		id: text()
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		recipeSectionId: text()
			.notNull()
			.references(() => recipeSections.id, { onDelete: 'cascade' }),
		raw: text(),
		ingredientId: text().references(() => ingredients.id),
		quantity: real(), // nullable for "to taste"
		unitId: text().references(() => ingredientUnits.id),
		preparation: text(), // chopped, diced, etc.
		modifier: text(), // optional, substitute, etc.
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
		index('recipe_ingredients_section_id_idx').on(table.recipeSectionId),
		index('recipe_ingredients_ingredient_id_idx').on(table.ingredientId),
		index('recipe_ingredients_section_id_order_idx').on(table.recipeSectionId, table.order),
	],
);
