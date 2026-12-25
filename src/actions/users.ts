'use server';
import { env } from 'cloudflare:workers';
import type { ActionState } from '@kad-products/shed/response';
import { actionFailure, actionSuccess } from '@kad-products/shed/response';
import { requestInfo, serverAction } from 'rwsdk/worker';
import { requireAuthentication, requirePermissions } from '@/interrupters';
import { getUserByUsername, updateUser } from '@/repositories';
import { usersSchemas } from '@/schemas';
import type { UserAdminEditInput, UserDBRead, UserIdentificationFormInput } from '@/types';

export const saveUser = serverAction([requireAuthentication, requirePermissions('users:update'), _saveUser]);
export const userIdentification = serverAction([requirePermissions('users:register'), _userIdentification]);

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

export async function _userIdentification(
	formData: UserIdentificationFormInput,
	submitAction: string | undefined,
): Promise<ActionState<UserDBRead>> {
	const { ctx } = requestInfo;

	const parsed = usersSchemas.userIdentification.safeParse(formData);
	if (!parsed.success) {
		return actionFailure<UserDBRead>(parsed.error, 'Validation failed', false);
	}

	let matchingUser: UserDBRead | undefined;
	let caughtError: Error | undefined;
	try {
		matchingUser = await getUserByUsername(parsed.data.username, ctx.logger);
	} catch (error) {
		ctx.logger.debug(`Did not find user ${parsed.data.username}`);
		caughtError = error as Error;
	}

	if (submitAction === 'register') {
		if (matchingUser) {
			return actionFailure<UserDBRead>(
				new Error(`Existing user found`),
				'Username already in use',
				env.KAD_PRODUCTS_ENVIRONMENT !== 'production',
			);
		} else {
			return actionFailure<UserDBRead>(caughtError, 'Username not found', env.KAD_PRODUCTS_ENVIRONMENT !== 'production');
		}
	} else {
		if (matchingUser) {
			return actionSuccess<UserDBRead>(matchingUser);
		} else {
			return actionFailure<UserDBRead>(caughtError, 'Username not found', env.KAD_PRODUCTS_ENVIRONMENT !== 'production');
		}
	}
}
