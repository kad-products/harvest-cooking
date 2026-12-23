import { StepError } from '@kad-products/shed/errors';
import type { Logger } from '@kad-products/shed/logger';
import type {
	ParsedRecipeScrape,
	ParsedRecipeScrapeCookingMethod,
	ParsedRecipeScrapeImage,
	RecipeScrapeJsonLdNode,
	RecipeScrapeSource,
} from '@/types';
import { findRecipeNode } from '@/utils';

export async function transformScrapeToRecipe(source: RecipeScrapeSource, logger: Logger): Promise<ParsedRecipeScrape> {
	const recipe = findRecipeNode(source.jsonld);
	if (!recipe) {
		throw new StepError(400, 'No Recipe schema found in payload', 'No recipe found in payload');
	}
	logger.info('Found recipe');

	try {
		const title = typeof recipe.name === 'string' ? unescapeHtml(recipe.name).trim() : null;
		if (!title) {
			throw new Error('Recipe has no name');
		}

		const description = typeof recipe.description === 'string' ? unescapeHtml(recipe.description).trim() : undefined;

		const rawIngredients = Array.isArray(recipe.recipeIngredient)
			? (recipe.recipeIngredient as unknown[]).filter((i): i is string => typeof i === 'string')
			: [];

		// assuming just a single section for a scrape right now
		const sections = [
			{
				order: 0,
				ingredients: rawIngredients.map((ing, idx) => ({
					raw: ing,
					order: idx,
				})),
				cookingMethods: parseCookingMethods(recipe.recipeInstructions),
			},
		];

		const result = {
			title,
			description,
			source: source.url,
			servings: parseServings(recipe.recipeYield),
			prepTime: typeof recipe.prepTime === 'string' ? parseDuration(recipe.prepTime) : undefined,
			cookTime: typeof recipe.cookTime === 'string' ? parseDuration(recipe.cookTime) : undefined,
			coverImage: parseImageField(recipe.image),
			sections,
		};

		logger.debug(`Transformed scrape to recipe: "${result.title}"`);
		return result;
	} catch (err) {
		logger.warn('Error transforming JSON-LD payload to recipe', { error: err });
		throw new StepError(
			400,
			'Could not extract a recipe from the page content',
			`Error transforming JSON-LD payload to recipe: ${err}`,
			false,
			err,
		);
	}
}

//  _     _ _______ _____        _______
//  |     |    |      |   |      |______
//  |_____|    |    __|__ |_____ ______|
//
function unescapeHtml(str: string): string {
	return str
		.replace(/&#39;/g, "'")
		.replace(/&amp;/g, '&')
		.replace(/&quot;/g, '"')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>');
}

// Parses ISO 8601 duration strings like PT15M, PT1H30M to minutes
function parseDuration(duration: string): number | undefined {
	if (!duration) return undefined;
	const match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?/);
	if (!match) return undefined;
	const hours = parseInt(match[1] ?? '0', 10);
	const minutes = parseInt(match[2] ?? '0', 10);
	const total = hours * 60 + minutes;
	return total > 0 ? total : undefined;
}

function parseInstructions(raw: unknown): { stepNumber: number; instruction: string }[] {
	if (!raw) return [];

	// Plain string
	if (typeof raw === 'string') {
		return [{ stepNumber: 1, instruction: raw.trim() }];
	}

	if (!Array.isArray(raw)) {
		throw new Error(`Instructions data is not an array: ${JSON.stringify(raw)}`);
	}

	return raw.flatMap((item, i) => {
		// Array of strings
		if (typeof item === 'string') {
			return [{ stepNumber: i + 1, instruction: item.trim() }];
		}

		// HowToStep objects
		if (item && typeof item === 'object') {
			const node = item as RecipeScrapeJsonLdNode;
			const text = typeof node.text === 'string' ? node.text.trim() : null;
			if (text) return [{ stepNumber: i + 1, instruction: text }];
		}

		throw new Error(`Unexpected structure or data type for instructions: ${JSON.stringify(raw)}`);
	});
}

function parseCookingMethods(raw: unknown): ParsedRecipeScrapeCookingMethod[] {
	// Not an array — fall back to single Standard method
	if (!Array.isArray(raw)) {
		return [{ name: 'Standard', order: 0, instructions: parseInstructions(raw) }];
	}

	// Empty array — single Standard method with no instructions
	if (raw.length === 0) {
		return [{ name: 'Standard', order: 0, instructions: [] }];
	}

	const isSection = (item: unknown): item is RecipeScrapeJsonLdNode =>
		!!item && typeof item === 'object' && (item as RecipeScrapeJsonLdNode)['@type'] === 'HowToSection';

	// If no HowToSection items, all items are plain steps — single Standard method
	if (!raw.some(isSection)) {
		return [{ name: 'Standard', order: 0, instructions: parseInstructions(raw) }];
	}

	// Mixed or all-section array: flat HowToStep items → Standard, each HowToSection → its own method
	const flatSteps = raw.filter(item => !isSection(item));
	const sections = raw.filter(isSection);

	const result: ParsedRecipeScrapeCookingMethod[] = [];
	let order = 0;

	if (flatSteps.length > 0) {
		result.push({ name: 'Standard', order: order++, instructions: parseInstructions(flatSteps) });
	}

	for (const section of sections) {
		const name = typeof section.name === 'string' ? section.name : `Method ${order + 1}`;
		const steps = Array.isArray(section.itemListElement) ? section.itemListElement : [];
		result.push({ name, order: order++, instructions: parseInstructions(steps) });
	}

	return result;
}

function parseServings(raw: unknown): number | undefined {
	if (!raw) return undefined;
	const str = String(raw).trim();
	const num = parseInt(str, 10);
	return Number.isNaN(num) ? undefined : num;
}

function parseImageField(raw: unknown): ParsedRecipeScrapeImage | undefined {
	// Handle array — take the first element
	if (Array.isArray(raw)) {
		return raw.length > 0 ? parseImageField(raw[0]) : undefined;
	}

	// Plain string URL
	if (typeof raw === 'string' && raw.length > 0) {
		return { url: raw };
	}

	// ImageObject
	if (raw && typeof raw === 'object') {
		const obj = raw as RecipeScrapeJsonLdNode;
		const url = typeof obj.url === 'string' ? obj.url : undefined;
		if (!url) return undefined;
		return {
			url,
			width: typeof obj.width === 'number' ? obj.width : undefined,
			height: typeof obj.height === 'number' ? obj.height : undefined,
		};
	}

	return undefined;
}
