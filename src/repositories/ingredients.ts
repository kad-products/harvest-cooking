import type { Logger } from '@kad-products/shed/logger';
import { validateUuid } from '@kad-products/shed/utils';
import { and, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import { RzRepositoryError, RzRepositoryErrorTypes } from '@/classes';
import db from '@/db';
import { ingredients, verifications } from '@/models';
import type { IngredientDBRead, IngredientFormInput, IngredientWithSeasons, VerificationDBRead } from '@/types';

export async function getIngredientById(ingredientId: string, logger: Logger): Promise<IngredientWithSeasons> {
	if (!validateUuid(ingredientId)) {
		throw new RzRepositoryError(RzRepositoryErrorTypes.InvalidUUID, [ingredientId, 'Ingredient']);
	}

	logger.debug(`Fetching ingredient ${ingredientId}`);
	const ingredient = await db.query.ingredients.findFirst({
		where: { id: ingredientId, deletedAt: { isNull: true } },
		with: {
			seasons: {
				with: {
					verifications: true,
				},
			},
			verifications: true,
		},
	});

	if (!ingredient) {
		throw new RzRepositoryError(RzRepositoryErrorTypes.UnexpectedRecordCount, [0, 1, 'Ingredient']);
	}

	return ingredient;
}

type IngredientLookupOptions = {
	verifiedOnly?: boolean;
};

export async function getIngredients(
	{ verifiedOnly = false }: IngredientLookupOptions,
	logger: Logger,
): Promise<IngredientDBRead[]> {
	logger.debug('Fetching all ingredients');

	const ingredientsList = await db
		.select()
		.from(ingredients)
		.where(and(isNull(ingredients.deletedAt), verifiedOnly ? isNotNull(ingredients.lastVerifiedAt) : undefined));
	logger.debug(`Fetched ${ingredientsList.length} ingredients`);
	return ingredientsList;
}

export async function createIngredient(
	ingredient: IngredientFormInput,
	userId: string,
	logger: Logger,
): Promise<IngredientDBRead> {
	logger.debug(`Creating ingredient ${ingredient.name}`);
	ingredient.name = normalizeApostrophes(ingredient.name);
	const [newIngredient] = await db
		.insert(ingredients)
		.values({ ...ingredient, createdBy: userId })
		.returning();

	logger.info(`Created ingredient ${newIngredient.id}`);
	return newIngredient;
}

export async function updateIngredient(
	ingredientId: string,
	ingredient: IngredientFormInput,
	userId: string,
	logger: Logger,
): Promise<IngredientDBRead> {
	if (!validateUuid(ingredientId)) {
		throw new RzRepositoryError(RzRepositoryErrorTypes.InvalidUUID, [ingredientId, 'Ingredient']);
	}

	ingredient.name = normalizeApostrophes(ingredient.name);

	logger.debug(`Updating ingredient ${ingredientId}`);
	const [updatedIngredient] = await db
		.update(ingredients)
		.set({ ...ingredient, updatedBy: userId, updatedAt: sql`(datetime('now', 'localtime'))` })
		.where(eq(ingredients.id, ingredientId))
		.returning();

	if (!updatedIngredient) {
		throw new RzRepositoryError(RzRepositoryErrorTypes.UnexpectedRecordCount, [0, 1, 'Ingredient']);
	}

	logger.info(`Updated ingredient ${updatedIngredient.id}`);
	return updatedIngredient;
}

export async function getIngredientsByNames(names: string[], logger: Logger): Promise<IngredientDBRead[]> {
	if (names.length === 0) {
		return [];
	}

	const normalizedNames = names.map(n => normalizeApostrophes(n));

	logger.debug(`Fetching ingredients by ${normalizedNames.length} names`);

	const BATCH_SIZE = 100;
	const results = (
		await Promise.all(
			Array.from({ length: Math.ceil(normalizedNames.length / BATCH_SIZE) }, (_, i) =>
				db
					.select()
					.from(ingredients)
					.where(
						and(
							inArray(ingredients.name, normalizedNames.slice(i * BATCH_SIZE, (i + 1) * BATCH_SIZE)),
							isNull(ingredients.deletedAt),
						),
					),
			),
		)
	).flat();

	logger.debug(`Found ${results.length} ingredients by name`);
	return results;
}

export async function ensureIngredientsByName(
	ingredientNames: string[],
	userId: string,
	logger: Logger,
): Promise<IngredientDBRead[]> {
	logger.debug(`Ensuring ${ingredientNames.length} ingredients`);

	const normalizedNames = ingredientNames.map(n => normalizeApostrophes(n));

	try {
		const BATCH_SIZE = 100;
		const existingIngredients = (
			await Promise.all(
				Array.from({ length: Math.ceil(normalizedNames.length / BATCH_SIZE) }, (_, i) =>
					db
						.select()
						.from(ingredients)
						.where(inArray(ingredients.name, normalizedNames.slice(i * BATCH_SIZE, (i + 1) * BATCH_SIZE))),
				),
			)
		).flat();

		logger.debug(`Found ${existingIngredients.length} existing ingredients`);

		const savedIngredients = await Promise.all(
			normalizedNames.map(async ing => {
				try {
					const matchingIngredient = existingIngredients.find(existing => existing.name === ing);
					if (matchingIngredient) {
						const [updatedIngredient] = await db
							.update(ingredients)
							.set({
								name: ing,
								updatedAt: sql`(datetime('now', 'localtime'))`,
								updatedBy: userId,
							})
							.where(eq(ingredients.id, matchingIngredient.id))
							.returning();

						logger.info(`Updated ingredient ${updatedIngredient.id}`);
						return updatedIngredient;
					} else {
						const [newIngredient] = await db
							.insert(ingredients)
							.values({
								name: ing,
								createdBy: userId,
							})
							.returning();

						logger.info(`Created ingredient ${newIngredient.id} for string ${ing}`);
						return newIngredient;
					}
				} catch (err) {
					logger.error(`Error saving ingredient ${ing}: ${err}`);
					throw err;
				}
			}),
		);

		logger.info(`Ensured ${savedIngredients.length} ingredients exist`);

		return savedIngredients;
	} catch (err) {
		logger.error(`Error saving ingredients: ${err}`);
		throw err;
	}
}

export async function verifyIngredient(
	ingredientId: string,
	userId: string,
	logger: Logger,
): Promise<{ ingredient: IngredientDBRead; verification: VerificationDBRead }> {
	if (!validateUuid(ingredientId)) {
		throw new RzRepositoryError(RzRepositoryErrorTypes.InvalidUUID, [ingredientId, 'Ingredient']);
	}
	logger.debug(`Verifying ingredient ${ingredientId}`);

	const [verificationRecord] = await db
		.insert(verifications)
		.values({
			ingredientId,
			createdBy: userId,
		})
		.returning();

	const [updatedIngredient] = await db
		.update(ingredients)
		.set({
			lastVerifiedAt: verificationRecord.createdAt,
			updatedAt: verificationRecord.createdAt,
			updatedBy: userId,
		})
		.where(eq(ingredients.id, ingredientId))
		.returning();

	logger.info(`Marked ingredient ${ingredientId} as verified`);

	return {
		ingredient: updatedIngredient,
		verification: verificationRecord,
	};
}

export function normalizeApostrophes(s: string): string {
	// U+0027 straight apostrophe
	// U+2018 left single quote
	// U+02BC modifier letter apostrophe
	//
	// all normalize to U+2019 right single quote
	return s.replace(/[\u0027\u2018\u02BC]/g, '\u2019');
}
