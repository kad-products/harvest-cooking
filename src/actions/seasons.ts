'use server';
import { env } from 'cloudflare:workers';
import type { ActionState } from '@kad-products/shed/response';
import { actionFailure, actionSuccess } from '@kad-products/shed/response';
import { requestInfo, serverAction } from 'rwsdk/worker';
import { requireAuthentication, requirePermissions } from '@/interrupters';
import { createSeason, updateSeason } from '@/repositories';
import { seasonsSchemas } from '@/schemas';
import type { SeasonDBRead, SeasonFormInput } from '@/types';

export const saveSeason = serverAction([
	requireAuthentication,
	requirePermissions('seasons:create', 'seasons:update'),
	_saveSeason,
]);

/**
 * @private - exported for testing only, do not use directly
 */
export async function _saveSeason(formData: SeasonFormInput): Promise<ActionState<SeasonDBRead>> {
	const { ctx } = requestInfo;
	// biome-ignore lint/style/noNonNullAssertion: guaranteed by requireAuthentication in serverAction chain
	const userId = ctx.user!.id;

	requestInfo.ctx.logger.debug('Season form data received', { id: formData.id, name: formData.name });

	try {
		const parsed = seasonsSchemas.form.safeParse(formData);
		if (!parsed.success) {
			return actionFailure<SeasonDBRead>(parsed.error, 'Validation failed', false);
		}
		if (parsed.data.id) {
			const updatedSeason = await updateSeason(parsed.data.id, parsed.data, userId, requestInfo.ctx.logger);
			return actionSuccess<SeasonDBRead>(updatedSeason);
		}
		const createdSeason = await createSeason(parsed.data, userId, requestInfo.ctx.logger);
		return actionSuccess<SeasonDBRead>(createdSeason);
	} catch (error) {
		requestInfo.ctx.logger.error('Failed to save season', { error });
		return actionFailure<SeasonDBRead>(error, 'Failed to save season', env.KAD_PRODUCTS_ENVIRONMENT !== 'production');
	}
}
