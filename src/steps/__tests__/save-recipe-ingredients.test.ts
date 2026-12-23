import { StepError } from '@kad-products/shed/errors';
import { createNoopLogger } from '@kad-products/shed/logger';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveRecipeIngredients } from '@/steps';
import type { RecipeIngredientDBRead, RecipeSectionIngredientsInput } from '@/types';

vi.mock('@/repositories', () => ({
	updateRecipeIngredients: vi.fn(),
}));

import { updateRecipeIngredients } from '@/repositories';

const logger = createNoopLogger();
const recipeId = 'recipe-123';
const userId = '00000000-0000-0000-0000-000000000001';
const sectionId = 'section-456';
const mockIngredients = [
	{ id: 'ing-1', recipeSectionId: sectionId, raw: 'flour', order: 0 },
] as unknown as RecipeIngredientDBRead[];

describe('saveRecipeIngredients', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('saves ingredients for a single section and keys the result by sectionId', async () => {
		vi.mocked(updateRecipeIngredients).mockResolvedValue(mockIngredients);
		const ingredientsData: RecipeSectionIngredientsInput[] = [{ sectionId, ingredients: [] }];

		const result = await saveRecipeIngredients(recipeId, ingredientsData, userId, logger);

		expect(updateRecipeIngredients).toHaveBeenCalledWith(sectionId, [], userId, logger);
		expect(result).toEqual({ [sectionId]: mockIngredients });
	});

	it('saves ingredients for multiple sections', async () => {
		const sectionId2 = 'section-789';
		vi.mocked(updateRecipeIngredients).mockResolvedValue(mockIngredients);
		const ingredientsData: RecipeSectionIngredientsInput[] = [
			{ sectionId, ingredients: [] },
			{ sectionId: sectionId2, ingredients: [] },
		];

		const result = await saveRecipeIngredients(recipeId, ingredientsData, userId, logger);

		expect(updateRecipeIngredients).toHaveBeenCalledTimes(2);
		expect(result).toHaveProperty(sectionId);
		expect(result).toHaveProperty(sectionId2);
	});

	it('throws StepError 400 when updateRecipeIngredients fails', async () => {
		vi.mocked(updateRecipeIngredients).mockRejectedValue(new Error('DB connection error'));
		const ingredientsData: RecipeSectionIngredientsInput[] = [{ sectionId, ingredients: [] }];

		await expect(saveRecipeIngredients(recipeId, ingredientsData, userId, logger)).rejects.toThrow(StepError);
		await expect(saveRecipeIngredients(recipeId, ingredientsData, userId, logger)).rejects.toMatchObject({ code: 400 });
	});

	it('throws StepError when updateRecipeIngredients throws a non-Error value', async () => {
		vi.mocked(updateRecipeIngredients).mockRejectedValueOnce('string error');
		const ingredientsData: RecipeSectionIngredientsInput[] = [{ sectionId, ingredients: [] }];

		await expect(saveRecipeIngredients(recipeId, ingredientsData, userId, logger)).rejects.toThrow(StepError);
	});
});
