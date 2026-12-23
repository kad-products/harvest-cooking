import { StepError } from '@kad-products/shed/errors';
import type { Logger } from '@kad-products/shed/logger';
import { recipesSchemas } from '@/schemas';
import type { ParsedRecipeScrape, RecipeScrapeData } from '@/types';

export async function validateAsRecipe(
	transformedRecipe: ParsedRecipeScrape,
	userId: string,
	logger: Logger,
): Promise<RecipeScrapeData> {
	try {
		const parsed = recipesSchemas.scrape.safeParse({ authorId: userId, ...transformedRecipe });

		if (parsed.error) {
			const fieldErrors = JSON.stringify(parsed.error.flatten().fieldErrors);
			logger.warn('Recipe data failed validation', { fieldErrors: parsed.error.flatten().fieldErrors });
			throw new StepError(400, 'The recipe data could not be validated', `Recipe data failed validation: ${fieldErrors}`);
		}

		logger.debug(`Recipe data validated successfully`);
		return parsed.data;
	} catch (err) {
		if (err instanceof StepError) throw err;
		logger.warn(`Unexpected error validating recipe payload: ${err}`);
		throw new StepError(400, 'Failed to validate recipe', `Unexpected error validating recipe payload: ${err}`, false, err);
	}
}
