import { createNoopLogger } from '@kad-products/shed/logger';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/repositories', () => ({
	updateRecipeIngredient: vi.fn(),
}));

vi.mock('../parse-raw-ingredient', () => ({
	parseRawIngredient: vi.fn((raw: string) => raw),
}));

import { updateRecipeIngredient } from '@/repositories';
import { updateRecipeIngredientsWithIngredientIds } from '@/steps';
import type { IngredientDBRead, RecipeIngredientDBRead } from '@/types';

const logger = createNoopLogger();
const userId = '00000000-0000-0000-0000-000000000001';

const makeRecipeIngredient = (overrides: Partial<RecipeIngredientDBRead> = {}): RecipeIngredientDBRead =>
	({
		id: 'ri-1',
		raw: 'flour',
		ingredientId: null,
		recipeSectionId: 'section-1',
		order: 0,
		quantity: null,
		unitId: null,
		notes: null,
		...overrides,
	}) as unknown as RecipeIngredientDBRead;

const makeVerifiedIngredient = (overrides: Partial<IngredientDBRead> = {}): IngredientDBRead =>
	({
		id: 'ingredient-1',
		name: 'flour',
		...overrides,
	}) as unknown as IngredientDBRead;

describe('updateRecipeIngredientsWithIngredientIds', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('updates recipe ingredients that match a verified ingredient by name', async () => {
		const ri = makeRecipeIngredient({ id: 'ri-1', raw: 'flour' });
		const vi2 = makeVerifiedIngredient({ id: 'ingredient-flour', name: 'flour' });
		const updatedRi = { ...ri, ingredientId: vi2.id };
		vi.mocked(updateRecipeIngredient).mockResolvedValue(updatedRi as any);

		const result = await updateRecipeIngredientsWithIngredientIds([ri], [vi2], userId, logger);

		expect(updateRecipeIngredient).toHaveBeenCalledWith('ri-1', { ingredientId: 'ingredient-flour' }, userId, logger);
		expect(result).toEqual([updatedRi]);
	});

	it('skips recipe ingredients with no matching verified ingredient', async () => {
		const ri = makeRecipeIngredient({ id: 'ri-2', raw: 'exotic spice' });
		const vi2 = makeVerifiedIngredient({ id: 'ingredient-flour', name: 'flour' });

		const result = await updateRecipeIngredientsWithIngredientIds([ri], [vi2], userId, logger);

		expect(updateRecipeIngredient).not.toHaveBeenCalled();
		expect(result).toEqual([]);
	});

	it('uses empty string when raw is null/undefined', async () => {
		const ri = makeRecipeIngredient({ id: 'ri-3', raw: null as any });
		// parseRawIngredient will be called with '' — no verified ingredient named '' exists
		const vi2 = makeVerifiedIngredient({ id: 'ingredient-flour', name: 'flour' });

		const result = await updateRecipeIngredientsWithIngredientIds([ri], [vi2], userId, logger);

		expect(updateRecipeIngredient).not.toHaveBeenCalled();
		expect(result).toEqual([]);
	});

	it('returns an empty array when allRecipeIngredients is empty', async () => {
		const vi2 = makeVerifiedIngredient();

		const result = await updateRecipeIngredientsWithIngredientIds([], [vi2], userId, logger);

		expect(updateRecipeIngredient).not.toHaveBeenCalled();
		expect(result).toEqual([]);
	});

	it('handles multiple recipe ingredients with partial matches', async () => {
		const ri1 = makeRecipeIngredient({ id: 'ri-1', raw: 'flour' });
		const ri2 = makeRecipeIngredient({ id: 'ri-2', raw: 'unknown ingredient' });
		const verifiedFlour = makeVerifiedIngredient({ id: 'ingredient-flour', name: 'flour' });
		const updatedRi1 = { ...ri1, ingredientId: verifiedFlour.id };
		vi.mocked(updateRecipeIngredient).mockResolvedValue(updatedRi1 as any);

		const result = await updateRecipeIngredientsWithIngredientIds([ri1, ri2], [verifiedFlour], userId, logger);

		expect(updateRecipeIngredient).toHaveBeenCalledTimes(1);
		expect(updateRecipeIngredient).toHaveBeenCalledWith('ri-1', { ingredientId: 'ingredient-flour' }, userId, logger);
		expect(result).toEqual([updatedRi1]);
	});
});
