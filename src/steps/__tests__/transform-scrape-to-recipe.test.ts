import { StepError } from '@kad-products/shed/errors';
import { createNoopLogger } from '@kad-products/shed/logger';
import { describe, expect, it } from 'vitest';
import { transformScrapeToRecipe } from '@/steps';
import type { RecipeScrapeSource } from '@/types';

const logger = createNoopLogger();

const baseRecipe = {
	'@type': 'Recipe',
	name: 'Test Recipe',
	description: 'A tasty recipe',
	recipeIngredient: ['2 cups flour', '1 cup sugar'],
	recipeInstructions: [
		{ '@type': 'HowToStep', text: 'Mix flour and sugar' },
		{ '@type': 'HowToStep', text: 'Bake at 350F for 30 minutes' },
	],
	recipeYield: '4',
	prepTime: 'PT15M',
	cookTime: 'PT1H',
};

function payload(recipe: Record<string, unknown>): RecipeScrapeSource {
	return { url: 'https://example.com/recipe', jsonld: [recipe] };
}

describe('transformScrapeToRecipe', () => {
	it('transforms a complete recipe payload', async () => {
		const result = await transformScrapeToRecipe(payload(baseRecipe), logger);

		expect(result.title).toBe('Test Recipe');
		expect(result.description).toBe('A tasty recipe');
		expect(result.source).toBe('https://example.com/recipe');
		expect(result.servings).toBe(4);
		expect(result.prepTime).toBe(15);
		expect(result.cookTime).toBe(60);
		expect(result.sections).toHaveLength(1);
		expect(result.sections[0].ingredients).toEqual([
			{ raw: '2 cups flour', order: 0 },
			{ raw: '1 cup sugar', order: 1 },
		]);
		expect(result.sections[0].cookingMethods[0].instructions).toEqual([
			{ stepNumber: 1, instruction: 'Mix flour and sugar' },
			{ stepNumber: 2, instruction: 'Bake at 350F for 30 minutes' },
		]);
	});

	it('finds a recipe node inside an @graph wrapper', async () => {
		const result = await transformScrapeToRecipe(
			{ url: 'https://example.com/recipe', jsonld: [{ '@graph': [baseRecipe] }] },
			logger,
		);

		expect(result.title).toBe('Test Recipe');
	});

	it('accepts @type as an array containing Recipe', async () => {
		const result = await transformScrapeToRecipe(payload({ ...baseRecipe, '@type': ['Recipe', 'Thing'] }), logger);

		expect(result.title).toBe('Test Recipe');
	});

	it('handles instructions as a plain string', async () => {
		const result = await transformScrapeToRecipe(
			payload({ ...baseRecipe, recipeInstructions: 'Combine all ingredients and bake.' }),
			logger,
		);

		expect(result.sections[0].cookingMethods[0].instructions).toEqual([
			{ stepNumber: 1, instruction: 'Combine all ingredients and bake.' },
		]);
	});

	it('handles instructions as an array of strings', async () => {
		const result = await transformScrapeToRecipe(
			payload({ ...baseRecipe, recipeInstructions: ['Preheat oven.', 'Mix ingredients.', 'Bake 30 minutes.'] }),
			logger,
		);

		expect(result.sections[0].cookingMethods[0].instructions).toEqual([
			{ stepNumber: 1, instruction: 'Preheat oven.' },
			{ stepNumber: 2, instruction: 'Mix ingredients.' },
			{ stepNumber: 3, instruction: 'Bake 30 minutes.' },
		]);
	});

	it('handles mixed HowToStep and HowToSection items, collecting flat steps into Standard and each section as its own method', async () => {
		const result = await transformScrapeToRecipe(
			payload({
				...baseRecipe,
				recipeInstructions: [
					{ '@type': 'HowToStep', text: 'Preheat the oven.' },
					{ '@type': 'HowToStep', text: 'Grease a baking pan.' },
					{
						'@type': 'HowToSection',
						name: 'Stovetop',
						itemListElement: [{ '@type': 'HowToStep', text: 'Heat on medium.' }],
					},
					{
						'@type': 'HowToSection',
						name: 'Oven',
						itemListElement: [
							{ '@type': 'HowToStep', text: 'Bake at 350F.' },
							{ '@type': 'HowToStep', text: 'Cool for 10 minutes.' },
						],
					},
				],
			}),
			logger,
		);

		expect(result.sections[0].cookingMethods).toEqual([
			{
				name: 'Standard',
				order: 0,
				instructions: [
					{ stepNumber: 1, instruction: 'Preheat the oven.' },
					{ stepNumber: 2, instruction: 'Grease a baking pan.' },
				],
			},
			{
				name: 'Stovetop',
				order: 1,
				instructions: [{ stepNumber: 1, instruction: 'Heat on medium.' }],
			},
			{
				name: 'Oven',
				order: 2,
				instructions: [
					{ stepNumber: 1, instruction: 'Bake at 350F.' },
					{ stepNumber: 2, instruction: 'Cool for 10 minutes.' },
				],
			},
		]);
	});

	it('handles instructions as HowToSection objects, producing one cooking method per section', async () => {
		const result = await transformScrapeToRecipe(
			payload({
				...baseRecipe,
				recipeInstructions: [
					{
						'@type': 'HowToSection',
						name: 'Prep',
						itemListElement: [{ '@type': 'HowToStep', text: 'Chop the onion.' }],
					},
					{
						'@type': 'HowToSection',
						name: 'Cook',
						itemListElement: [
							{ '@type': 'HowToStep', text: 'Heat oil in pan.' },
							{ '@type': 'HowToStep', text: 'Add onion and cook until soft.' },
						],
					},
				],
			}),
			logger,
		);

		expect(result.sections[0].cookingMethods).toEqual([
			{
				name: 'Prep',
				order: 0,
				instructions: [{ stepNumber: 1, instruction: 'Chop the onion.' }],
			},
			{
				name: 'Cook',
				order: 1,
				instructions: [
					{ stepNumber: 1, instruction: 'Heat oil in pan.' },
					{ stepNumber: 2, instruction: 'Add onion and cook until soft.' },
				],
			},
		]);
	});

	it('returns empty ingredients when recipeIngredient is absent', async () => {
		const { recipeIngredient: _, ...noIngredients } = baseRecipe;
		const result = await transformScrapeToRecipe(payload(noIngredients), logger);

		expect(result.sections[0].ingredients).toEqual([]);
	});

	it('returns empty instructions when recipeInstructions is absent', async () => {
		const { recipeInstructions: _, ...noInstructions } = baseRecipe;
		const result = await transformScrapeToRecipe(payload(noInstructions), logger);

		expect(result.sections[0].cookingMethods[0].instructions).toEqual([]);
	});

	it('returns Standard method with empty instructions when recipeInstructions is an empty array', async () => {
		const result = await transformScrapeToRecipe(payload({ ...baseRecipe, recipeInstructions: [] }), logger);

		expect(result.sections[0].cookingMethods).toEqual([{ name: 'Standard', order: 0, instructions: [] }]);
	});

	it('throws StepError 400 when recipeInstructions is a non-array object', async () => {
		await expect(
			transformScrapeToRecipe(payload({ ...baseRecipe, recipeInstructions: { type: 'unexpected' } }), logger),
		).rejects.toMatchObject({ code: 400 });
	});

	it('throws StepError 400 when a HowToStep item has no text field', async () => {
		await expect(
			transformScrapeToRecipe(payload({ ...baseRecipe, recipeInstructions: [{ '@type': 'HowToStep' }] }), logger),
		).rejects.toMatchObject({ code: 400 });
	});

	it('unescapes HTML entities in the title', async () => {
		const result = await transformScrapeToRecipe(
			payload({ ...baseRecipe, name: 'Mom&#39;s &amp; Dad&#39;s Favorite &quot;Special&quot;' }),
			logger,
		);

		expect(result.title).toBe(`Mom's & Dad's Favorite "Special"`);
	});

	it.each([
		['PT15M', 15],
		['PT1H', 60],
		['PT1H30M', 90],
		['PT2H15M', 135],
	])('parses ISO 8601 duration %s as %d minutes', async (duration, expected) => {
		const result = await transformScrapeToRecipe(payload({ ...baseRecipe, prepTime: duration }), logger);

		expect(result.prepTime).toBe(expected);
	});

	it('returns undefined prepTime when duration string is empty', async () => {
		const result = await transformScrapeToRecipe(payload({ ...baseRecipe, prepTime: '' }), logger);
		expect(result.prepTime).toBeUndefined();
	});

	it('returns undefined prepTime when duration string does not match ISO 8601 pattern', async () => {
		const result = await transformScrapeToRecipe(payload({ ...baseRecipe, prepTime: 'P1D' }), logger);
		expect(result.prepTime).toBeUndefined();
	});

	it('returns undefined prepTime when duration resolves to zero minutes', async () => {
		const result = await transformScrapeToRecipe(payload({ ...baseRecipe, prepTime: 'PT0M' }), logger);
		expect(result.prepTime).toBeUndefined();
	});

	it('parses servings from a string with trailing text', async () => {
		const result = await transformScrapeToRecipe(payload({ ...baseRecipe, recipeYield: '6 servings' }), logger);

		expect(result.servings).toBe(6);
	});

	it('returns undefined servings when recipeYield is non-numeric text', async () => {
		const result = await transformScrapeToRecipe(payload({ ...baseRecipe, recipeYield: 'serves about six' }), logger);

		expect(result.servings).toBeUndefined();
	});

	it('throws StepError 400 when an instruction array item is neither a string nor an object', async () => {
		await expect(transformScrapeToRecipe(payload({ ...baseRecipe, recipeInstructions: [42] }), logger)).rejects.toMatchObject({
			code: 400,
		});
	});

	it('uses Method N fallback when a HowToSection has no string name', async () => {
		const result = await transformScrapeToRecipe(
			payload({
				...baseRecipe,
				recipeInstructions: [
					{
						'@type': 'HowToSection',
						name: 42,
						itemListElement: [{ '@type': 'HowToStep', text: 'Do the thing.' }],
					},
				],
			}),
			logger,
		);

		expect(result.sections[0].cookingMethods[0].name).toBe('Method 1');
	});

	it('uses empty instructions when a HowToSection has no itemListElement', async () => {
		const result = await transformScrapeToRecipe(
			payload({
				...baseRecipe,
				recipeInstructions: [{ '@type': 'HowToSection', name: 'Prep' }],
			}),
			logger,
		);

		expect(result.sections[0].cookingMethods[0].instructions).toEqual([]);
	});

	it('throws StepError 400 when no Recipe node is found in the payload', async () => {
		const noRecipePayload: RecipeScrapeSource = {
			url: 'https://example.com',
			jsonld: [{ '@type': 'WebPage', name: 'Not a recipe' }],
		};

		await expect(transformScrapeToRecipe(noRecipePayload, logger)).rejects.toThrow(StepError);
		await expect(transformScrapeToRecipe(noRecipePayload, logger)).rejects.toMatchObject({ code: 400 });
	});

	it('throws StepError 400 when the recipe node has no name', async () => {
		const { name: _, ...noName } = baseRecipe;

		await expect(transformScrapeToRecipe(payload(noName), logger)).rejects.toThrow(StepError);
		await expect(transformScrapeToRecipe(payload(noName), logger)).rejects.toMatchObject({ code: 400 });
	});

	it('throws StepError 400 when the recipe name is not a string', async () => {
		await expect(transformScrapeToRecipe(payload({ ...baseRecipe, name: 42 }), logger)).rejects.toThrow(StepError);
	});

	describe('cover image extraction', () => {
		it('extracts image from an ImageObject', async () => {
			const result = await transformScrapeToRecipe(
				payload({
					...baseRecipe,
					image: { '@type': 'ImageObject', url: 'https://example.com/photo.jpg', width: 1500, height: 1125 },
				}),
				logger,
			);

			expect(result.coverImage).toEqual({ url: 'https://example.com/photo.jpg', width: 1500, height: 1125 });
		});

		it('extracts image from a plain string URL', async () => {
			const result = await transformScrapeToRecipe(payload({ ...baseRecipe, image: 'https://example.com/photo.jpg' }), logger);

			expect(result.coverImage).toEqual({ url: 'https://example.com/photo.jpg' });
		});

		it('extracts image from an array, using the first element', async () => {
			const result = await transformScrapeToRecipe(
				payload({
					...baseRecipe,
					image: [
						{ '@type': 'ImageObject', url: 'https://example.com/first.jpg', width: 1500, height: 1125 },
						{ '@type': 'ImageObject', url: 'https://example.com/second.jpg', width: 400, height: 300 },
					],
				}),
				logger,
			);

			expect(result.coverImage?.url).toBe('https://example.com/first.jpg');
		});

		it('extracts image from an ImageObject missing width/height', async () => {
			const result = await transformScrapeToRecipe(
				payload({ ...baseRecipe, image: { '@type': 'ImageObject', url: 'https://example.com/photo.jpg' } }),
				logger,
			);

			expect(result.coverImage).toEqual({ url: 'https://example.com/photo.jpg' });
		});

		it('returns undefined coverImage when image field is absent', async () => {
			const result = await transformScrapeToRecipe(payload(baseRecipe), logger);
			expect(result.coverImage).toBeUndefined();
		});

		it('returns undefined coverImage when ImageObject has no url', async () => {
			const result = await transformScrapeToRecipe(
				payload({ ...baseRecipe, image: { '@type': 'ImageObject', thumbnailUrl: 'https://example.com/thumb.jpg' } }),
				logger,
			);

			expect(result.coverImage).toBeUndefined();
		});

		it('returns undefined coverImage when image array is empty', async () => {
			const result = await transformScrapeToRecipe(payload({ ...baseRecipe, image: [] }), logger);
			expect(result.coverImage).toBeUndefined();
		});
	});
});
