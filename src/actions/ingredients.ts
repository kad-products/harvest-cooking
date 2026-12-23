'use server';
import { env } from 'cloudflare:workers';
import type { ActionState } from '@kad-products/shed/response';
import { actionFailure, actionSuccess } from '@kad-products/shed/response';
import { requestInfo, serverAction } from 'rwsdk/worker';
import { requireAuthentication, requirePermissions } from '@/interrupters';
import { createIngredient, updateIngredient } from '@/repositories';
import { ingredientsSchemas } from '@/schemas';
import type { IngredientDBRead, IngredientFormInput } from '@/types';

export const saveIngredient = serverAction([
	requireAuthentication,
	requirePermissions('ingredients:create', 'ingredients:update'),
	_saveIngredient,
]);

/**
 * @private - exported for testing only, do not use directly
 */
export async function _saveIngredient(formData: IngredientFormInput): Promise<ActionState<IngredientDBRead>> {
	const { ctx } = requestInfo;
	// biome-ignore lint/style/noNonNullAssertion: guaranteed by requireAuthentication in serverAction chain
	const userId = ctx.user!.id;

	try {
		const parsed = ingredientsSchemas.form.safeParse(formData);
		if (!parsed.success) {
			return actionFailure<IngredientDBRead>(parsed.error, 'Validation failed', false);
		}
		if (parsed.data.id) {
			const updatedIngredient = await updateIngredient(parsed.data.id, parsed.data, userId, requestInfo.ctx.logger);
			return actionSuccess<IngredientDBRead>(updatedIngredient);
		}
		const createdIngredient = await createIngredient({ name: parsed.data.name }, userId, requestInfo.ctx.logger);
		return actionSuccess<IngredientDBRead>(createdIngredient);
	} catch (error) {
		requestInfo.ctx.logger.error('Failed to add ingredient', { error });
		return actionFailure<IngredientDBRead>(error, 'Failed to add ingredient', env.KAD_PRODUCTS_ENVIRONMENT !== 'production');
	}
}
