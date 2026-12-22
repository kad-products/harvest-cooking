import { AccessError } from '@kad-products/shed/errors';
import { getRequestInfo } from 'rwsdk/worker';
import type { Permission } from '@/types';

export const requirePermissions = (...required: Permission[]): (() => Promise<void>) => {
	if (!required || required.length === 0) {
		throw new AccessError(500, `Required permission check requires at least one permission`);
	}
	return async () => {
		const { ctx } = getRequestInfo();
		const missing = required.filter(p => !ctx.permissions?.includes(p));

		if (missing.length > 0) {
			throw new AccessError(403, 'Forbidden');
		}
	};
};
