'use server';
import { env } from 'cloudflare:workers';
import type { ActionState } from '@kad-products/shed/response';
import { actionFailure, actionSuccess } from '@kad-products/shed/response';
import { requestInfo, serverAction } from 'rwsdk/worker';
import { requireAuthentication, requirePermissions } from '@/interrupters';
import { createGrowingZone, updateGrowingZone } from '@/repositories';
import { growingZonesSchemas } from '@/schemas';
import type { GrowingZoneDBRead, GrowingZoneFormInput } from '@/types';

export const saveGrowingZone = serverAction([
	requireAuthentication,
	requirePermissions('growing-zones:update', 'growing-zones:create'),
	_saveGrowingZone,
]);

/**
 * @private - exported for testing only, do not use directly
 */
export async function _saveGrowingZone(formData: GrowingZoneFormInput): Promise<ActionState<GrowingZoneDBRead>> {
	const { ctx } = requestInfo;
	// biome-ignore lint/style/noNonNullAssertion: guaranteed by requireAuthentication in serverAction chain
	const userId = ctx.user!.id;

	requestInfo.ctx.logger.debug('Growing zone form data received', { id: formData.id, code: formData.code });

	try {
		const parsed = growingZonesSchemas.form.safeParse(formData);
		if (!parsed.success) {
			return actionFailure<GrowingZoneDBRead>(parsed.error, 'Validation failed', false);
		}
		if (parsed.data.id) {
			const updatedGrowingZone = await updateGrowingZone(parsed.data.id, parsed.data, userId, requestInfo.ctx.logger);
			return actionSuccess<GrowingZoneDBRead>(updatedGrowingZone);
		}
		const createdGrowingZone = await createGrowingZone(parsed.data, userId, requestInfo.ctx.logger);
		return actionSuccess<GrowingZoneDBRead>(createdGrowingZone);
	} catch (error) {
		requestInfo.ctx.logger.error('Failed to save growing zone', { error });
		return actionFailure<GrowingZoneDBRead>(error, 'Failed to save growing zone', env.KAD_PRODUCTS_ENVIRONMENT !== 'production');
	}
}
