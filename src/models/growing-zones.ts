import crypto from 'node:crypto';
import { sql } from 'drizzle-orm';
import { snakeCase, text } from 'drizzle-orm/sqlite-core';
import { users } from './users';

export const growingZones = snakeCase.table('growing_zones', {
	id: text()
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	code: text().notNull().unique(),
	name: text().notNull(),
	createdAt: text().notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))`),
	createdBy: text()
		.notNull()
		.references(() => users.id),
	updatedAt: text(),
	updatedBy: text().references(() => users.id),
	deletedAt: text(),
	deletedBy: text().references(() => users.id),
});
