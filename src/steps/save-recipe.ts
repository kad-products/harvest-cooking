import { StepError } from '@kad-products/shed/errors';
import type { Logger } from '@kad-products/shed/logger';
import { createRecipe, updateRecipe } from '@/repositories';
import type { RecipeDBRead, RecipeWriteInput } from '@/types';

export async function saveRecipe(recipeData: RecipeWriteInput, userId: string, logger: Logger): Promise<RecipeDBRead> {
	let recipe: RecipeDBRead;
	try {
		if (recipeData.id) {
			recipe = await updateRecipe(recipeData.id, recipeData, userId, logger);
		} else {
			recipe = await createRecipe(recipeData, userId, logger);
		}
		logger.info(`Recipe ${recipe.id} saved`);
	} catch (error) {
		logger.warn(`Error saving recipe: ${error}`);
		throw new StepError(400, 'Failed to save recipe', `Error saving recipe: ${error}`, false, error);
	}
	return recipe;
}
