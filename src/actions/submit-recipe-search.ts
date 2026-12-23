'use server';
import { env } from 'cloudflare:workers';
import type { ActionState } from '@kad-products/shed/response';
import { actionFailure, actionSuccess } from '@kad-products/shed/response';
import { requestInfo, serverAction } from 'rwsdk/worker';
import { requirePermissions } from '@/interrupters';
import { searchRecipes } from '@/repositories';
import type { InSeasonRecipeSearchFormInput, RecipeDBRead } from '@/types';

export const submitRecipeSearch = serverAction([requirePermissions('recipes:read'), _submitRecipeSearch]);

/**
 * @private - exported for testing only, do not use directly
 */
export async function _submitRecipeSearch(formData: InSeasonRecipeSearchFormInput): Promise<ActionState<RecipeDBRead[]>> {
	try {
		requestInfo.ctx.logger.debug('In-season recipe search request received', {
			id: formData.growingZoneId,
			recipeSearchTerm: formData.recipeSearchTerm,
		});

		const matchedRecipes = await searchRecipes(
			{ growingZoneId: formData.growingZoneId, term: formData.recipeSearchTerm, month: Number(formData.searchMonth) },
			requestInfo.ctx.logger,
		);

		return actionSuccess<RecipeDBRead[]>(matchedRecipes);
	} catch (err) {
		return actionFailure(err, 'Search failed unexpectedly', env.KAD_PRODUCTS_ENVIRONMENT !== 'production');
	}
}
