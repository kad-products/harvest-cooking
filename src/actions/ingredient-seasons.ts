'use server';
import { env } from 'cloudflare:workers';
import type { ActionState } from '@kad-products/shed/response';
import { actionFailure, actionSuccess } from '@kad-products/shed/response';
import { requestInfo, serverAction } from 'rwsdk/worker';
import { requireAuthentication, requirePermissions } from '@/interrupters';
import { createIngredientSeason, updateIngredientSeason } from '@/repositories';
import { ingredientSeasonsSchemas } from '@/schemas';
import type { IngredientSeasonDBRead, IngredientSeasonFormInput } from '@/types';

export const saveIngredientSeason = serverAction([
	requireAuthentication,
	requirePermissions('ingredients:update'),
	_saveIngredientSeason,
]);

/**
 * @private - exported for testing only, do not use directly
 */
export async function _saveIngredientSeason(formData: IngredientSeasonFormInput): Promise<ActionState<IngredientSeasonDBRead>> {
	const { ctx } = requestInfo;
	// biome-ignore lint/style/noNonNullAssertion: guaranteed by requireAuthentication in serverAction chain
	const userId = ctx.user!.id;

	requestInfo.ctx.logger.debug('Ingredient season form data received', { id: formData.id, ingredientId: formData.ingredientId });

	try {
		const parsed = ingredientSeasonsSchemas.form.safeParse(formData);
		if (!parsed.success) {
			return actionFailure<IngredientSeasonDBRead>(parsed.error, 'Validation failed', false);
		}
		if (parsed.data.id) {
			const updatedIngredientSeason = await updateIngredientSeason(parsed.data.id, parsed.data, userId, requestInfo.ctx.logger);
			return actionSuccess<IngredientSeasonDBRead>(updatedIngredientSeason);
		}
		const createdIngredientSeason = await createIngredientSeason(parsed.data, userId, requestInfo.ctx.logger);
		return actionSuccess<IngredientSeasonDBRead>(createdIngredientSeason);
	} catch (error) {
		requestInfo.ctx.logger.error('Failed to save ingredient season', { error });
		return actionFailure<IngredientSeasonDBRead>(
			error,
			'Failed to save ingredient season',
			env.KAD_PRODUCTS_ENVIRONMENT !== 'production',
		);
	}
}
