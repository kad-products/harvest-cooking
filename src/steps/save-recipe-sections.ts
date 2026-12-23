import { StepError } from '@kad-products/shed/errors';
import type { Logger } from '@kad-products/shed/logger';
import { updateRecipeSections } from '@/repositories';
import type { RecipeSectionDBRead, RecipeSectionWriteInput } from '@/types';

export async function saveRecipeSections(
	recipeId: string,
	sectionsData: RecipeSectionWriteInput[],
	userId: string,
	logger: Logger,
): Promise<RecipeSectionDBRead[]> {
	let sections: RecipeSectionDBRead[];
	try {
		sections = await updateRecipeSections(recipeId, sectionsData, userId, logger);
		logger.info(`Saved ${sections.length} sections for recipe ${recipeId}`);
	} catch (error) {
		logger.warn(`Error saving sections for recipe ${recipeId}: ${error}`);
		throw new StepError(
			400,
			'Failed to save recipe sections',
			`Error saving sections for recipe ${recipeId}: ${error}`,
			false,
			error,
		);
	}
	return sections;
}
