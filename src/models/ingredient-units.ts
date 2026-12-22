import crypto from 'node:crypto';
import { sql } from 'drizzle-orm';
import { snakeCase, text } from 'drizzle-orm/sqlite-core';
import { users } from './users';

export const ingredientUnits = snakeCase.table('ingredient_units', {
	id: text()
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	name: text().notNull(),
	abbreviation: text().notNull(),
	type: text().notNull(), // volume, weight, count, etc.
	createdAt: text().notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))`),
	createdBy: text()
		.notNull()
		.references(() => users.id),
	updatedAt: text(),
	updatedBy: text().references(() => users.id),
	deletedAt: text(),
	deletedBy: text().references(() => users.id),
});
