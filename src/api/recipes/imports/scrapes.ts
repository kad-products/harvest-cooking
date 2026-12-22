import { env } from 'cloudflare:workers';
import { StepError } from '@kad-products/shed/errors';
import type { DefaultAppContext, RequestInfo } from 'rwsdk/worker';
import { trackScrapeAttempt } from '@/analytics';
import { apiErrorResponse, successResponse } from '@/api/utils';
import { requireAuthentication, requirePermissions } from '@/interrupters';
import { createRecipeScrapeAttempt, linkRecipeScrapeToRecipe, updateRecipeScrapeStatus } from '@/repositories';
import {
	fetchAndStoreCoverImage,
	initializeScrape,
	parseBodyJson,
	saveRecipe,
	saveRecipeCookingMethods,
	saveRecipeIngredients,
	saveRecipeSections,
	transformScrapeToRecipe,
	validateAsRecipe,
} from '@/steps';
import type {
	ImageDBRead,
	RecipeCookingMethodWriteInput,
	RecipeIngredientWriteInput,
	RecipeInstructionWriteInput,
	RecipeScrapeDBRead,
} from '@/types';

export default {
	post: [requireAuthentication, requirePermissions('recipes:scrape'), _postHandler] as const,
};

/**
 * @private - exported for testing only, do not use directly
 */
export async function _postHandler({ request, ctx }: RequestInfo<DefaultAppContext>): Promise<Response> {
	// biome-ignore lint/style/noNonNullAssertion: guaranteed by requireAuthentication interrupter
	const userId = ctx.user!.id;

	const startedAt = Date.now();
	let sourceDomain = 'unknown';

	let recipeScrape: RecipeScrapeDBRead | undefined;
	try {
		const parsedBodyJson = await parseBodyJson(request);
		sourceDomain = parsedBodyJson.url ? new URL(parsedBodyJson.url).hostname : 'unknown';
		recipeScrape = await initializeScrape(parsedBodyJson, userId, ctx.logger);

		const transformedRecipe = await transformScrapeToRecipe(parsedBodyJson, ctx.logger);
		await updateRecipeScrapeStatus(recipeScrape.id, 'TRANSFORMED', null, userId, ctx.logger);

		// Non-fatal: image fetch failure logs and returns null rather than failing the scrape
		let coverImage: ImageDBRead | null = null;
		if (transformedRecipe.coverImage) {
			try {
				coverImage = await fetchAndStoreCoverImage(transformedRecipe.coverImage, userId, ctx.logger);
			} catch (err) {
				if (err instanceof StepError && err.retryable) {
					const workflowInstance = await env.RECIPE_SCRAPE_COVER_IMAGE_RETRY_WORKFLOW.get(recipeScrape.id);
					if (workflowInstance) {
						ctx.logger.info(`Existing cover image retry workflow found for scrape ${recipeScrape.id}, not creating a new one`);
					} else {
						await env.RECIPE_SCRAPE_COVER_IMAGE_RETRY_WORKFLOW.create({
							id: recipeScrape.id,
							params: {
								coverImage: transformedRecipe.coverImage,
								recipeScrapeId: recipeScrape.id,
								userId,
							},
						});
					}
				}
			}
		}

		const validatedRecipe = await validateAsRecipe(transformedRecipe, userId, ctx.logger);
		await updateRecipeScrapeStatus(recipeScrape.id, 'VALIDATED', null, userId, ctx.logger);

		const savedRecipe = await saveRecipe({ ...validatedRecipe, coverImageId: coverImage?.id ?? null }, userId, ctx.logger);
		await linkRecipeScrapeToRecipe(recipeScrape.id, savedRecipe.id, userId, ctx.logger);
		await updateRecipeScrapeStatus(recipeScrape.id, 'RECIPE_SAVED', null, userId, ctx.logger);

		const savedSections = await saveRecipeSections(savedRecipe.id, validatedRecipe.sections, userId, ctx.logger);
		await updateRecipeScrapeStatus(recipeScrape.id, 'SECTIONS_SAVED', null, userId, ctx.logger);

		const cookingMethodsData = Array.from(
			validatedRecipe.sections.entries().map(([index, section]) => {
				const savedSection = savedSections[index];
				return {
					sectionId: savedSection.id,
					cookingMethods: section.cookingMethods as (RecipeCookingMethodWriteInput & {
						instructions: RecipeInstructionWriteInput[];
					})[],
				};
			}),
		);
		await saveRecipeCookingMethods(savedRecipe.id, cookingMethodsData, userId, ctx.logger);
		await updateRecipeScrapeStatus(recipeScrape.id, 'COOKING_METHODS_SAVED', null, userId, ctx.logger);

		const ingredientsData = Array.from(
			validatedRecipe.sections.entries().map(([index, section]) => {
				const savedSection = savedSections[index];
				return {
					sectionId: savedSection.id,
					ingredients: section.ingredients as RecipeIngredientWriteInput[],
				};
			}),
		);
		await saveRecipeIngredients(savedRecipe.id, ingredientsData, userId, ctx.logger);
		await updateRecipeScrapeStatus(recipeScrape.id, 'INGREDIENTS_SAVED', null, userId, ctx.logger);

		recipeScrape = await updateRecipeScrapeStatus(recipeScrape.id, 'COMPLETED', null, userId, ctx.logger);
		await createRecipeScrapeAttempt(
			recipeScrape.id,
			'api',
			null,
			'COMPLETED',
			null,
			import.meta.env.VITE_APP_VERSION,
			userId,
			ctx.logger,
		);
	} catch (err) {
		if (recipeScrape) {
			await updateRecipeScrapeStatus(recipeScrape.id, 'FAILED', (err as Error).message, userId, ctx.logger);
			await createRecipeScrapeAttempt(
				recipeScrape.id,
				'api',
				null,
				'FAILED',
				(err as Error).message,
				import.meta.env.VITE_APP_VERSION,
				userId,
				ctx.logger,
			);
		}
		const duration = Date.now() - startedAt;
		trackScrapeAttempt({
			domain: sourceDomain,
			success: false,
			durationMs: duration,
			userId,
		});
		return apiErrorResponse(err, 'Error processing recipe scrape');
	}
	const duration = Date.now() - startedAt;
	trackScrapeAttempt({
		domain: sourceDomain,
		success: true,
		durationMs: duration,
		userId,
	});
	return successResponse(recipeScrape);
}
