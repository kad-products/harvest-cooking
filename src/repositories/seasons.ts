import type { Logger } from '@kad-products/shed/logger';
import { validateUuid } from '@kad-products/shed/utils';
import { eq, isNull, sql } from 'drizzle-orm';
import { RzRepositoryError, RzRepositoryErrorTypes } from '@/classes';
import db from '@/db';
import { seasons } from '@/models';
import type { SeasonDBRead, SeasonWithIngredients, SeasonWriteInput } from '@/types';

export async function getSeasons(logger: Logger): Promise<SeasonDBRead[]> {
	logger.debug('Fetching all seasons');
	const allSeasons = await db.select().from(seasons).where(isNull(seasons.deletedAt));
	logger.debug(`Fetched ${allSeasons.length} seasons`);
	return allSeasons;
}

export async function getSeasonById(seasonId: string, logger: Logger): Promise<SeasonWithIngredients> {
	if (!validateUuid(seasonId)) {
		throw new RzRepositoryError(RzRepositoryErrorTypes.InvalidUUID, [seasonId, 'Season']);
	}

	logger.debug(`Fetching season ${seasonId}`);
	const season = await db.query.seasons.findFirst({
		where: { id: seasonId, deletedAt: { isNull: true } },
		with: {
			seasonalIngredients: {
				where: { deletedAt: { isNull: true } },
				with: {
					ingredient: true,
				},
			},
		},
	});

	if (!season) {
		throw new RzRepositoryError(RzRepositoryErrorTypes.UnexpectedRecordCount, [0, 1, 'Season']);
	}

	logger.debug(`Fetched season ${seasonId}`);
	return season;
}

export async function createSeason(season: SeasonWriteInput, userId: string, logger: Logger): Promise<SeasonDBRead> {
	logger.debug('Creating season');

	const createdSeasons = await db
		.insert(seasons)
		.values({
			...season,
			createdBy: userId,
		})
		.returning();

	const result = createdSeasons[0];
	logger.info(`Created season ${result.id}`);
	return result;
}

export async function deleteSeason(seasonId: string, actingUserId: string, logger: Logger): Promise<SeasonDBRead> {
	if (!validateUuid(seasonId)) {
		throw new RzRepositoryError(RzRepositoryErrorTypes.InvalidUUID, [seasonId, 'Season']);
	}

	logger.debug(`Deleting season ${seasonId}`);
	const deleted = await db
		.update(seasons)
		.set({ deletedAt: sql`(datetime('now', 'localtime'))`, deletedBy: actingUserId })
		.where(eq(seasons.id, seasonId))
		.returning();

	if (deleted.length !== 1) {
		throw new RzRepositoryError(RzRepositoryErrorTypes.UnexpectedRecordCount, [deleted.length, 1, 'Season']);
	}

	logger.info(`Deleted season ${seasonId}`);
	return deleted[0];
}

export async function updateSeason(
	seasonId: string,
	seasonData: SeasonWriteInput,
	userId: string,
	logger: Logger,
): Promise<SeasonDBRead> {
	logger.debug(`Updating season ${seasonId}`);

	const updatedSeasons = await db
		.update(seasons)
		.set({
			...seasonData,
			updatedAt: sql`(datetime('now', 'localtime'))`,
			updatedBy: userId,
		})
		.where(eq(seasons.id, seasonId))
		.returning();

	if (updatedSeasons.length !== 1) {
		throw new RzRepositoryError(RzRepositoryErrorTypes.UnexpectedRecordCount, [updatedSeasons.length, 1, 'Season']);
	}
	logger.info(`Updated season ${seasonId}`);
	return updatedSeasons[0];
}
