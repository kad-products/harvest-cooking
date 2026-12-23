'use server';
import { env } from 'cloudflare:workers';
import type { ActionState } from '@kad-products/shed/response';
import { actionFailure, actionSuccess } from '@kad-products/shed/response';
import { requestInfo, serverAction } from 'rwsdk/worker';
import { requireAuthentication, requirePermissions } from '@/interrupters';
import { verifyIngredient, verifyIngredientSeason } from '@/repositories';
import { verificationsSchemas } from '@/schemas';
import type { VerificationDBRead, VerificationFormInput } from '@/types';

export const saveVerification = serverAction([
	requireAuthentication,
	requirePermissions('verifications:create'),
	_saveVerification,
]);

/**
 * @private - exported for testing only, do not use directly
 */
export async function _saveVerification(formData: VerificationFormInput): Promise<ActionState<VerificationDBRead>> {
	const { ctx } = requestInfo;
	// biome-ignore lint/style/noNonNullAssertion: guaranteed by requireAuthentication in serverAction chain
	const userId = ctx.user!.id;

	requestInfo.ctx.logger.debug('Verification form data received', {
		id: formData.id,
		ingredientId: formData.ingredientId,
		ingredientSeasonId: formData.ingredientSeasonId,
	});

	try {
		const parsed = verificationsSchemas.form.safeParse(formData);
		if (!parsed.success) {
			return actionFailure<VerificationDBRead>(parsed.error, 'Validation failed', false);
		}
		if (parsed.data.id) {
			requestInfo.ctx.logger.error('Updating existing verifications is not implemented yet');
			return actionFailure<VerificationDBRead>([
				{ severity: 'error', message: 'Updating existing verifications is not implemented yet' },
			]);
		} else {
			if (parsed.data.ingredientSeasonId) {
				if (!parsed.data.ingredientId) {
					requestInfo.ctx.logger.error(
						`Ingredient Season ID ${parsed.data.ingredientSeasonId} provided but no Ingredient ID, both must be present for an ingredient season verification`,
					);
					return actionFailure<VerificationDBRead>([
						{ severity: 'error', message: 'Request to verify season ingredient must also include parent ingredient ID' },
					]);
				}
				const ingredientSeasonVerification = await verifyIngredientSeason(
					parsed.data.ingredientSeasonId,
					parsed.data.ingredientId,
					userId,
					requestInfo.ctx.logger,
				);
				return actionSuccess<VerificationDBRead>(ingredientSeasonVerification.verification);
			} else if (parsed.data.ingredientId) {
				const ingredientVerification = await verifyIngredient(parsed.data.ingredientId, userId, requestInfo.ctx.logger);
				return actionSuccess<VerificationDBRead>(ingredientVerification.verification);
			}
		}
		requestInfo.ctx.logger.error('Request did not include ingredientId or ingredientSeasonId');
		return actionFailure<VerificationDBRead>([
			{ severity: 'error', message: 'Request must include ingredientId or ingredientSeasonId' },
		]);
	} catch (error) {
		requestInfo.ctx.logger.error('Failed to save verification', { error });
		return actionFailure<VerificationDBRead>(error, 'Failed to save verification', env.KAD_PRODUCTS_ENVIRONMENT !== 'production');
	}
}
