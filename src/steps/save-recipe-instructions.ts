import { StepError } from '@kad-products/shed/errors';
import type { Logger } from '@kad-products/shed/logger';
import { updateRecipeInstructions } from '@/repositories';
import type { RecipeCookingMethodInstructionsInput, RecipeInstructionDBRead } from '@/types';

export async function saveRecipeInstructions(
	recipeId: string,
	instructionsData: RecipeCookingMethodInstructionsInput[],
	userId: string,
	logger: Logger,
): Promise<Record<string, RecipeInstructionDBRead[]>> {
	const savedInstructions: Record<string, RecipeInstructionDBRead[]> = {};
	for (const entry of instructionsData) {
		try {
			savedInstructions[entry.cookingMethodId] = await updateRecipeInstructions(
				entry.cookingMethodId,
				entry.instructions,
				userId,
				logger,
			);
			logger.info(`Saved instructions for recipe ${recipeId} cooking method ${entry.cookingMethodId}`);
		} catch (error) {
			logger.warn(`Error saving instructions for recipe ${recipeId} cooking method ${entry.cookingMethodId}: ${error}`);
			throw new StepError(
				400,
				'Failed to save recipe instructions',
				`Error saving instructions for recipe ${recipeId} cooking method ${entry.cookingMethodId}: ${error}`,
				false,
				error,
			);
		}
	}
	return savedInstructions;
}
