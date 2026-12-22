import crypto from 'node:crypto';
import { sql } from 'drizzle-orm';
import { index, integer, snakeCase, text } from 'drizzle-orm/sqlite-core';
import { users } from './users';

export const recipeUploadStatus = ['UPLOADED', 'PROCESSING', 'PROCESSED', 'FAILED'] as const;

export const recipeUploads = snakeCase.table(
	'recipe_uploads',
	{
		id: text()
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		userId: text()
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		originalFilename: text().notNull(),
		mimeType: text().notNull(),
		fileSize: integer().notNull(), // bytes
		status: text({ enum: recipeUploadStatus }).notNull().default('UPLOADED'),
		createdAt: text().notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))`),
		createdBy: text()
			.notNull()
			.references(() => users.id),
		updatedAt: text(),
		updatedBy: text().references(() => users.id),
		deletedAt: text(),
		deletedBy: text().references(() => users.id),
	},
	table => [index('recipe_uploads_user_id_idx').on(table.userId)],
);
