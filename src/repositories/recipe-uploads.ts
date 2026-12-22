import type { Logger } from '@kad-products/shed/logger';
import { validateUuid } from '@kad-products/shed/utils';
import { and, eq, isNull } from 'drizzle-orm';
import { RzRepositoryError, RzRepositoryErrorTypes } from '@/classes';
import db from '@/db';
import { recipeUploads } from '@/models';
import type { RecipeUploadDBRead, RecipeUploadWriteInput } from '@/types';

export async function createRecipeUpload(
	recipeUpload: RecipeUploadWriteInput,
	userId: string,
	actingUserId: string,
	logger: Logger,
): Promise<RecipeUploadDBRead> {
	logger.debug('Creating recipe upload');

	const recipesUploaded = await db
		.insert(recipeUploads)
		.values({
			...recipeUpload,
			userId,
			createdBy: actingUserId,
		})
		.returning();

	const result = recipesUploaded[0];
	logger.info(`Created recipe upload ${result.id}`);
	return result;
}

export async function getRecipeUploads(userId: string, logger: Logger): Promise<RecipeUploadDBRead[]> {
	logger.debug(`Fetching recipe uploads for user ${userId}`);
	const results = await db
		.select()
		.from(recipeUploads)
		.where(and(eq(recipeUploads.userId, userId), isNull(recipeUploads.deletedAt)));
	logger.debug(`Fetched ${results.length} recipe uploads`);
	return results;
}

export async function getRecipeUploadById(recipeUploadId: string, logger: Logger): Promise<RecipeUploadDBRead> {
	if (!validateUuid(recipeUploadId)) {
		throw new RzRepositoryError(RzRepositoryErrorTypes.InvalidUUID, [recipeUploadId, 'RecipeUpload']);
	}

	logger.debug(`Fetching recipe upload ${recipeUploadId}`);
	const matchedRecipeUploads = await db
		.select()
		.from(recipeUploads)
		.where(and(eq(recipeUploads.id, recipeUploadId), isNull(recipeUploads.deletedAt)));

	if (matchedRecipeUploads.length !== 1) {
		throw new RzRepositoryError(RzRepositoryErrorTypes.UnexpectedRecordCount, [matchedRecipeUploads.length, 1, 'RecipeUpload']);
	}

	return matchedRecipeUploads[0];
}
