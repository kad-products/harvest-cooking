'use server';
import { env } from 'cloudflare:workers';
import type { ActionState } from '@kad-products/shed/response';
import { actionFailure, actionSuccess } from '@kad-products/shed/response';
import { requestInfo, serverAction } from 'rwsdk/worker';
import { requireAuthentication, requirePermissions } from '@/interrupters';
import { recipesSchemas } from '@/schemas';
import { saveRecipeCookingMethods, saveRecipeIngredients, saveRecipeSections, saveRecipe as saveRecipeStep } from '@/steps';
import type {
	RecipeCookingMethodWriteInput,
	RecipeFormInput,
	RecipeIngredientWriteInput,
	RecipeInstructionWriteInput,
	RecipeSectionWriteInput,
} from '@/types';

export const saveRecipe = serverAction([
	requireAuthentication,
	requirePermissions('recipes:create', 'recipes:update'),
	_saveRecipe,
]);

/**
 * @private - exported for testing only, do not use directly
 */
export async function _saveRecipe(formData: RecipeFormInput): Promise<ActionState<RecipeFormInput>> {
	const { ctx } = requestInfo;
	// biome-ignore lint/style/noNonNullAssertion: guaranteed by requireAuthentication in serverAction chain
	const userId = ctx.user!.id;
	const logger = ctx.logger;

	const parsed = recipesSchemas.form.safeParse(formData);
	if (parsed.error) {
		return actionFailure<RecipeFormInput>(parsed.error, 'Validation failed', false);
	}

	try {
		const recipe = await saveRecipeStep(parsed.data, userId, logger);

		const savedSections = await saveRecipeSections(
			recipe.id,
			(parsed.data.sections ?? []) as RecipeSectionWriteInput[],
			userId,
			logger,
		);

		const cookingMethodsData = savedSections.map((savedSection, index) => ({
			sectionId: savedSection.id,
			cookingMethods: (parsed.data.sections?.[index]?.cookingMethods ?? []) as (RecipeCookingMethodWriteInput & {
				instructions: RecipeInstructionWriteInput[];
			})[],
		}));
		await saveRecipeCookingMethods(recipe.id, cookingMethodsData, userId, logger);

		const ingredientsData = savedSections.map((savedSection, index) => ({
			sectionId: savedSection.id,
			ingredients: (parsed.data.sections?.[index]?.ingredients ?? []) as RecipeIngredientWriteInput[],
		}));
		const savedIngredients = await saveRecipeIngredients(recipe.id, ingredientsData, userId, logger);

		return actionSuccess<RecipeFormInput>({
			...recipe,
			sections: savedSections.map((s, index) => ({
				...s,
				cookingMethods: parsed.data.sections?.[index]?.cookingMethods ?? [],
				ingredients: savedIngredients[s.id],
			})),
		} as unknown as RecipeFormInput);
	} catch (error) {
		return actionFailure<RecipeFormInput>(error, 'Failed to save recipe', env.KAD_PRODUCTS_ENVIRONMENT !== 'production');
	}
}
