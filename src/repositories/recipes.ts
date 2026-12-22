import type { Logger } from '@kad-products/shed/logger';
import { validateUuid } from '@kad-products/shed/utils';
import { and, eq, gt, gte, inArray, isNull, like, lte, or, type SQL, sql } from 'drizzle-orm';
import { RzRepositoryError, RzRepositoryErrorTypes } from '@/classes';
import db from '@/db';
import { ingredientSeasons, ingredients, recipeIngredients, recipeSections, recipes } from '@/models';
import type { RecipeDBRead, RecipeFilters, RecipeWithSections, RecipeWriteInput } from '@/types';

function buildRecipeWhere(filters: RecipeFilters): SQL<unknown> | undefined {
	return and(
		filters.source ? eq(recipes.source, filters.source) : undefined,
		filters.id ? inArray(recipes.id, filters.id) : undefined,
		isNull(recipes.deletedAt),
	);
}

export async function countRecipes(filters: RecipeFilters, logger: Logger): Promise<number> {
	logger.debug('Counting recipes');
	const result = await db.select({ total: sql<number>`count(*)` }).from(recipes).where(buildRecipeWhere(filters));
	logger.debug('Counted recipes');
	return result[0].total;
}

export async function getRecipes(filters: RecipeFilters, limit: number, offset: number, logger: Logger): Promise<RecipeDBRead[]> {
	logger.debug('Fetching recipes');
	const rows = await db.select().from(recipes).where(buildRecipeWhere(filters)).limit(limit).offset(offset);
	logger.debug(`Fetched ${rows.length} recipes`);
	return rows;
}

export async function getRecipeById(recipeId: string, logger: Logger): Promise<RecipeWithSections> {
	if (!validateUuid(recipeId)) {
		throw new RzRepositoryError(RzRepositoryErrorTypes.InvalidUUID, [recipeId, 'Recipe']);
	}

	logger.debug(`Fetching recipe ${recipeId}`);
	const recipe = await db.query.recipes.findFirst({
		where: { id: recipeId, deletedAt: { isNull: true } },
		with: {
			author: true,
			sections: {
				where: { deletedAt: { isNull: true } },
				orderBy: { order: 'asc' },
				with: {
					ingredients: {
						where: { deletedAt: { isNull: true } },
						orderBy: { order: 'asc' },
						with: {
							unit: true,
						},
					},
					cookingMethods: {
						where: { deletedAt: { isNull: true } },
						orderBy: { order: 'asc' },
						with: {
							instructions: {
								where: { deletedAt: { isNull: true } },
								orderBy: { stepNumber: 'asc' },
							},
						},
					},
				},
			},
		},
	});

	if (!recipe) {
		throw new RzRepositoryError(RzRepositoryErrorTypes.UnexpectedRecordCount, [0, 1, 'Recipe']);
	}

	logger.debug(`Fetched recipe ${recipeId}`);
	return recipe;
}

function normalizeSource(source: string | null | undefined): string | null | undefined {
	if (!source) return source;
	return source.replace(/^https?:\/\//, '').replace(/\/+$/, '');
}

export async function createRecipe(recipe: RecipeWriteInput, actingUserId: string, logger: Logger): Promise<RecipeDBRead> {
	logger.debug('Creating recipe');

	const insertedRecipes = await db
		.insert(recipes)
		.values({
			...recipe,
			source: normalizeSource(recipe.source),
			createdBy: actingUserId,
		})
		.returning();

	const result = insertedRecipes[0];
	logger.info(`Created recipe ${result.id}`);
	return result;
}

export async function deleteRecipe(recipeId: string, actingUserId: string, logger: Logger): Promise<RecipeDBRead> {
	if (!validateUuid(recipeId)) {
		throw new RzRepositoryError(RzRepositoryErrorTypes.InvalidUUID, [recipeId, 'Recipe']);
	}

	logger.debug(`Deleting recipe ${recipeId}`);
	const deleted = await db
		.update(recipes)
		.set({ deletedAt: sql`(datetime('now', 'localtime'))`, deletedBy: actingUserId })
		.where(eq(recipes.id, recipeId))
		.returning();

	if (deleted.length !== 1) {
		throw new RzRepositoryError(RzRepositoryErrorTypes.UnexpectedRecordCount, [deleted.length, 1, 'Recipe']);
	}

	logger.info(`Deleted recipe ${recipeId}`);
	return deleted[0];
}

export async function updateRecipeCoverImage(
	recipeId: string,
	coverImageId: string,
	actingUserId: string,
	logger: Logger,
): Promise<RecipeDBRead> {
	if (!validateUuid(recipeId)) {
		throw new RzRepositoryError(RzRepositoryErrorTypes.InvalidUUID, [recipeId, 'Recipe']);
	}

	logger.debug(`Setting cover image for recipe ${recipeId}`);

	const updated = await db
		.update(recipes)
		.set({
			coverImageId,
			updatedAt: sql`(datetime('now', 'localtime'))`,
			updatedBy: actingUserId,
		})
		.where(eq(recipes.id, recipeId))
		.returning();

	if (updated.length !== 1) {
		throw new RzRepositoryError(RzRepositoryErrorTypes.UnexpectedRecordCount, [updated.length, 1, 'Recipe']);
	}

	logger.info(`Set cover image ${coverImageId} on recipe ${recipeId}`);
	return updated[0];
}

export async function updateRecipe(
	recipeId: string,
	recipeData: RecipeWriteInput,
	actingUserId: string,
	logger: Logger,
): Promise<RecipeDBRead> {
	logger.debug(`Updating recipe ${recipeId}`);

	const updatedRecipes = await db
		.update(recipes)
		.set({
			...recipeData,
			source: normalizeSource(recipeData.source),
			updatedAt: sql`(datetime('now', 'localtime'))`,
			updatedBy: actingUserId,
		})
		.where(eq(recipes.id, recipeId))
		.returning();

	if (updatedRecipes.length !== 1) {
		throw new RzRepositoryError(RzRepositoryErrorTypes.UnexpectedRecordCount, [updatedRecipes.length, 1, 'Recipe']);
	}

	const result = updatedRecipes[0];
	logger.info(`Updated recipe ${result.id}`);
	return result;
}

type RecipeSearchOptions = {
	growingZoneId?: string;
	term?: string;
	month: number;
};

function isInSeason(month: number): SQL {
	return or(
		// Non-wrapping: e.g. March–August
		and(
			lte(ingredientSeasons.startMonth, ingredientSeasons.endMonth),
			lte(ingredientSeasons.startMonth, month),
			gte(ingredientSeasons.endMonth, month),
		),
		// Wrapping: e.g. November–February
		and(
			gt(ingredientSeasons.startMonth, ingredientSeasons.endMonth),
			or(lte(ingredientSeasons.startMonth, month), gte(ingredientSeasons.endMonth, month)),
		),
	) as SQL;
}

export async function searchRecipes(searchOptions: RecipeSearchOptions, logger: Logger): Promise<RecipeDBRead[]> {
	const { growingZoneId, term: searchTerm, month: searchMonth } = searchOptions;

	logger.debug(`Searching recipes for growingZoneId ${growingZoneId}, search term ${searchTerm}, and month ${searchMonth}`);

	const seasonalRecipeIds = db
		.select({ id: recipes.id })
		.from(recipes)
		.innerJoin(recipeSections, eq(recipes.id, recipeSections.recipeId))
		.innerJoin(recipeIngredients, eq(recipeSections.id, recipeIngredients.recipeSectionId))
		.innerJoin(ingredients, eq(recipeIngredients.ingredientId, ingredients.id))
		.innerJoin(ingredientSeasons, eq(ingredients.id, ingredientSeasons.ingredientId))
		.where(and(and(eq(ingredientSeasons.growingZoneId, growingZoneId ?? ''), isInSeason(searchMonth))));

	const searchResults = await db
		.select()
		.from(recipes)
		.where(and(inArray(recipes.id, seasonalRecipeIds), searchTerm ? like(recipes.title, `%${searchTerm}%`) : undefined))
		.orderBy(recipes.title);

	logger.debug(`Search found ${searchResults.length} results`);

	return searchResults;
}
