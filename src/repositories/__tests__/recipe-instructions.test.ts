import { createNoopLogger } from '@kad-products/shed/logger';
import { beforeEach, describe, expect, it } from 'vitest';
import db from '@/db';
import { createUser } from '@/repositories';
import { resetDb } from '../../../tests/mocks/db';
import { updateRecipeCookingMethods } from '../recipe-cooking-methods';
import { updateRecipeInstructions } from '../recipe-instructions';
import { updateRecipeSections } from '../recipe-sections';
import { createRecipe } from '../recipes';

const logger = createNoopLogger();

describe('recipe-instructions repository', () => {
	let testUserId: string;
	let testCookingMethodId: string;

	beforeEach(async () => {
		await resetDb();
		const user = await createUser('testuser', null, logger);
		testUserId = user.id;
		const recipe = await createRecipe({ authorId: testUserId, title: 'Test Recipe' }, testUserId, logger);
		const [section] = await updateRecipeSections(recipe.id, [{ title: 'Main', order: 1 }], testUserId, logger);
		const [method] = await updateRecipeCookingMethods(section.id, [{ name: 'Standard', order: 1 }], testUserId, logger);
		testCookingMethodId = method.id;
	});

	describe('updateRecipeInstructions', () => {
		it('returns empty array when called with no instructions and none exist', async () => {
			const result = await updateRecipeInstructions(testCookingMethodId, [], testUserId, logger);
			expect(result).toEqual([]);
		});

		it('inserts new instructions when none exist', async () => {
			const result = await updateRecipeInstructions(
				testCookingMethodId,
				[
					{ stepNumber: 1, instruction: 'Preheat oven to 350°F' },
					{ stepNumber: 2, instruction: 'Mix dry ingredients' },
				],
				testUserId,
				logger,
			);

			expect(result).toHaveLength(2);
		});

		it('sets recipeCookingMethodId and createdBy on new instructions', async () => {
			const result = await updateRecipeInstructions(
				testCookingMethodId,
				[{ stepNumber: 1, instruction: 'First step' }],
				testUserId,
				logger,
			);

			expect(result[0].recipeCookingMethodId).toBe(testCookingMethodId);
			expect(result[0].createdBy).toBe(testUserId);
		});

		it('assigns unique ids to new instructions', async () => {
			const result = await updateRecipeInstructions(
				testCookingMethodId,
				[
					{ stepNumber: 1, instruction: 'Step 1' },
					{ stepNumber: 2, instruction: 'Step 2' },
				],
				testUserId,
				logger,
			);

			expect(result[0].id).not.toBe(result[1].id);
		});

		it('updates existing instructions when id is provided', async () => {
			const initial = await updateRecipeInstructions(
				testCookingMethodId,
				[{ stepNumber: 1, instruction: 'Original' }],
				testUserId,
				logger,
			);
			const instructionId = initial[0].id;

			const result = await updateRecipeInstructions(
				testCookingMethodId,
				[{ id: instructionId, stepNumber: 1, instruction: 'Updated' }],
				testUserId,
				logger,
			);

			expect(result).toHaveLength(1);
			expect(result[0].id).toBe(instructionId);
			expect(result[0].instruction).toBe('Updated');
		});

		it('sets updatedBy on updated instructions', async () => {
			const initial = await updateRecipeInstructions(
				testCookingMethodId,
				[{ stepNumber: 1, instruction: 'Original' }],
				testUserId,
				logger,
			);

			const result = await updateRecipeInstructions(
				testCookingMethodId,
				[{ id: initial[0].id, stepNumber: 1, instruction: 'Updated' }],
				testUserId,
				logger,
			);

			expect(result[0].updatedBy).toBe(testUserId);
		});

		it('deletes instructions not present in the new list', async () => {
			const initial = await updateRecipeInstructions(
				testCookingMethodId,
				[
					{ stepNumber: 1, instruction: 'Keep' },
					{ stepNumber: 2, instruction: 'Remove' },
				],
				testUserId,
				logger,
			);

			const keepId = initial[0].id;

			await updateRecipeInstructions(
				testCookingMethodId,
				[{ id: keepId, stepNumber: 1, instruction: 'Keep' }],
				testUserId,
				logger,
			);

			const remaining = await db.query.recipeInstructions.findMany({
				where: { recipeCookingMethodId: testCookingMethodId, deletedAt: { isNull: true } },
			});
			expect(remaining).toHaveLength(1);
			expect(remaining[0].id).toBe(keepId);
		});

		it('handles mixed insert, update, and delete', async () => {
			const initial = await updateRecipeInstructions(
				testCookingMethodId,
				[
					{ stepNumber: 1, instruction: 'Keep and Update' },
					{ stepNumber: 2, instruction: 'Delete Me' },
				],
				testUserId,
				logger,
			);

			const keepId = initial[0].id;

			await updateRecipeInstructions(
				testCookingMethodId,
				[
					{ id: keepId, stepNumber: 1, instruction: 'Now Updated' },
					{ stepNumber: 2, instruction: 'Brand New' },
				],
				testUserId,
				logger,
			);

			const all = await db.query.recipeInstructions.findMany({
				where: { recipeCookingMethodId: testCookingMethodId, deletedAt: { isNull: true } },
			});
			expect(all).toHaveLength(2);

			const instructions = all.map(i => i.instruction);
			expect(instructions).toContain('Now Updated');
			expect(instructions).toContain('Brand New');
		});

		it('handles reordering stepNumbers that causes transient constraint conflicts', async () => {
			// Existing: step 1 = "Do things", step 2 = "Do more things"
			// Goal:     step 1 = "Start things" (new), step 2 = "Do things", step 3 = "Do more things"
			//
			// The concurrent Promise.all() updates attempt to set step1.stepNumber=2 while step2 still
			// holds stepNumber=2, violating the unique constraint on (recipeCookingMethodId, stepNumber).
			// This test should FAIL until the transactional two-phase update is implemented (see #30).

			const initial = await updateRecipeInstructions(
				testCookingMethodId,
				[
					{ stepNumber: 1, instruction: 'Do things' },
					{ stepNumber: 2, instruction: 'Do more things' },
				],
				testUserId,
				logger,
			);
			const [step1, step2] = initial.sort((a, b) => a.stepNumber - b.stepNumber);

			const result = await updateRecipeInstructions(
				testCookingMethodId,
				[
					{ id: step1.id, stepNumber: 2, instruction: 'Do things' }, // conflicts: step 2 already exists
					{ id: step2.id, stepNumber: 3, instruction: 'Do more things' },
					{ stepNumber: 1, instruction: 'Start things' },
				],
				testUserId,
				logger,
			);

			expect(result).toHaveLength(3);
			const sorted = result.sort((a, b) => a.stepNumber - b.stepNumber);
			expect(sorted[0].instruction).toBe('Start things');
			expect(sorted[1].instruction).toBe('Do things');
			expect(sorted[2].instruction).toBe('Do more things');
		});

		it('does not affect instructions in other cooking methods', async () => {
			const recipe = await createRecipe({ authorId: testUserId, title: 'Other Recipe' }, testUserId, logger);
			const [otherSection] = await updateRecipeSections(recipe.id, [{ title: 'Other', order: 1 }], testUserId, logger);
			const [otherMethod] = await updateRecipeCookingMethods(
				otherSection.id,
				[{ name: 'Standard', order: 1 }],
				testUserId,
				logger,
			);
			await updateRecipeInstructions(otherMethod.id, [{ stepNumber: 1, instruction: 'Other step' }], testUserId, logger);

			await updateRecipeInstructions(testCookingMethodId, [{ stepNumber: 1, instruction: 'My step' }], testUserId, logger);

			const otherInstructions = await db.query.recipeInstructions.findMany({
				where: { recipeCookingMethodId: otherMethod.id, deletedAt: { isNull: true } },
			});
			expect(otherInstructions).toHaveLength(1);
			expect(otherInstructions[0].instruction).toBe('Other step');
		});
	});
});
