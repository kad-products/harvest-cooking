import { InvalidUUIDError, NoRecordFoundError } from '@kad-products/shed/errors';
import type { Logger } from '@kad-products/shed/logger';
import { validateUuid } from '@kad-products/shed/utils';
import { and, eq, isNull, sql } from 'drizzle-orm';
import db from '@/db';
import { users } from '@/models';
import type { UserDBRead, UserWriteInput } from '@/types';

export async function getUsers(logger: Logger, includeDeleted = false): Promise<UserDBRead[]> {
	logger.debug('Fetching all users');
	return db
		.select()
		.from(users)
		.where(includeDeleted ? undefined : isNull(users.deletedAt));
}

export async function updateUser(
	id: string,
	data: Partial<UserWriteInput>,
	actingUserId: string,
	logger: Logger,
): Promise<UserDBRead> {
	if (!validateUuid(id)) {
		throw new InvalidUUIDError(id, 'User');
	}

	logger.debug(`Updating user ${id}`);
	const updated = await db
		.update(users)
		.set({ ...data, updatedAt: sql`(datetime('now', 'localtime'))`, updatedBy: actingUserId })
		.where(and(eq(users.id, id), isNull(users.deletedAt)))
		.returning();

	if (updated.length !== 1) {
		throw new NoRecordFoundError('User');
	}

	logger.info(`Updated user ${id}`);
	return updated[0];
}

export async function createUser(username: string, actingUserId: string | null, logger: Logger): Promise<UserDBRead> {
	logger.debug(`Creating user ${username}`);
	const user: UserWriteInput = {
		username,
	};
	const [insertedUser] = await db
		.insert(users)
		.values({ ...user, createdBy: actingUserId })
		.returning();
	logger.info(`Created user ${insertedUser.id}`);
	return insertedUser;
}

export async function deleteUser(id: string, actingUserId: string | null, logger: Logger): Promise<UserDBRead> {
	if (!validateUuid(id)) {
		throw new InvalidUUIDError(id, 'User');
	}

	logger.debug(`Deleting user ${id}`);
	const deleted = await db
		.update(users)
		.set({ deletedAt: sql`(datetime('now', 'localtime'))`, deletedBy: actingUserId })
		.where(eq(users.id, id))
		.returning();

	if (deleted.length !== 1) {
		throw new NoRecordFoundError('User');
	}

	logger.info(`Deleted user ${id}`);
	return deleted[0];
}

export async function getUserById(id: string, logger: Logger): Promise<UserDBRead> {
	if (!validateUuid(id)) {
		throw new InvalidUUIDError(id, 'User');
	}

	logger.debug(`Fetching user ${id}`);
	const matchedUsers = await db
		.select()
		.from(users)
		.where(and(eq(users.id, id), isNull(users.deletedAt)));

	if (matchedUsers.length !== 1) {
		throw new NoRecordFoundError('User');
	}

	return matchedUsers[0];
}

export async function getUserByUsername(username: string, logger: Logger): Promise<UserDBRead> {
	logger.debug(`Fetching username ${username}`);
	const matchedUsers = await db
		.select()
		.from(users)
		.where(and(eq(users.username, username), isNull(users.deletedAt)));

	if (matchedUsers.length !== 1) {
		throw new NoRecordFoundError('User');
	}

	return matchedUsers[0];
}
