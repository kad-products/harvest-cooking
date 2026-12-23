'use server';
import { env } from 'cloudflare:workers';
import type { ActionState } from '@kad-products/shed/response';
import { actionFailure, actionSuccess } from '@kad-products/shed/response';
import { requestInfo, serverAction } from 'rwsdk/worker';
import { requireAuthentication, requirePermissions } from '@/interrupters';
import { updateUser } from '@/repositories';
import { usersSchemas } from '@/schemas';
import type { UserAdminEditInput, UserDBRead } from '@/types';

export const saveUser = serverAction([requireAuthentication, requirePermissions('users:update'), _saveUser]);

/**
 * @private - exported for testing only, do not use directly
 */
export async function _saveUser(formData: UserAdminEditInput): Promise<ActionState<UserDBRead>> {
	const { ctx } = requestInfo;
	// biome-ignore lint/style/noNonNullAssertion: guaranteed by requireAuthentication in serverAction chain
	const userId = ctx.user!.id;

	const parsed = usersSchemas.adminEdit.safeParse(formData);
	if (!parsed.success) {
		return actionFailure<UserDBRead>(parsed.error, 'Validation failed', false);
	}

	try {
		const updated = await updateUser(
			parsed.data.id,
			{ username: parsed.data.username, role: parsed.data.role },
			userId,
			ctx.logger,
		);
		return actionSuccess<UserDBRead>(updated);
	} catch (error) {
		if (error instanceof Error && error.message.includes('UNIQUE constraint failed: users.username')) {
			return actionFailure<UserDBRead>([{ severity: 'error', message: 'Username is already taken', field: 'username' }]);
		}
		return actionFailure<UserDBRead>(error, 'Failed to save user', env.KAD_PRODUCTS_ENVIRONMENT !== 'production');
	}
}
