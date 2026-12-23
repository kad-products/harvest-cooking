import { createNoopLogger, type Logger } from '@kad-products/shed/logger';
import { toFormErrors } from '@kad-products/shed/response';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Permission } from '@/types';

const mockEnv = vi.hoisted(() => ({ KAD_PRODUCTS_ENVIRONMENT: 'development' as string }));
const capturedChain = vi.hoisted(() => ({ saveHandlers: [] as unknown[], clearHandlers: [] as unknown[] }));

vi.mock('cloudflare:workers', () => ({
	env: mockEnv,
}));

vi.mock('@kad-products/shed/browser-sessions', () => ({
	loadSessionFromRequest: vi.fn(),
	saveSession: vi.fn(),
}));

interface MockRequestInfo {
	request: Request;
	response: { headers: Headers };
	ctx: {
		user: { id: string } | null;
		permissions: Permission[];
		session: { sessionId: string } | undefined;
		logger: Logger;
	};
}

const mockRequestInfo: MockRequestInfo = {
	request: new Request('https://example.com'),
	response: { headers: new Headers() },
	ctx: {
		user: { id: 'test-user-id' },
		permissions: ['permissions:override'],
		session: { sessionId: 'test-session-id' },
		logger: createNoopLogger(),
	},
};

vi.mock('rwsdk/worker', () => ({
	get requestInfo() {
		return mockRequestInfo;
	},
	serverAction: (handlers: unknown[]) => {
		// Capture the chain for each action by the last handler identity
		// We capture both chains at import time, differentiated by content
		if (capturedChain.saveHandlers.length === 0) {
			capturedChain.saveHandlers = handlers;
		} else {
			capturedChain.clearHandlers = handlers;
		}
		return handlers[handlers.length - 1];
	},
}));

import { loadSessionFromRequest, saveSession } from '@kad-products/shed/browser-sessions';
import { requireAuthentication } from '@/interrupters';
import { _clearPermissionsOverride, _savePermissionsOverride } from '../permissions';

const baseSession = {
	userId: 'test-user-id',
	createdAt: new Date().toISOString(),
};

describe('savePermissionsOverride', () => {
	describe('serverAction chain', () => {
		it('includes requireAuthentication', () => {
			expect(capturedChain.saveHandlers).toContain(requireAuthentication);
		});

		it('includes requirePermissions for permissions:override', () => {
			// requirePermissions returns a function — check one of the non-terminal handlers
			// is a function (the closure returned by requirePermissions)
			const nonTerminal = capturedChain.saveHandlers.slice(0, -1);
			expect(nonTerminal.length).toBeGreaterThanOrEqual(2);
			expect(nonTerminal.some(h => typeof h === 'function')).toBe(true);
		});
	});
});

describe('clearPermissionsOverride', () => {
	describe('serverAction chain', () => {
		it('includes requireAuthentication', () => {
			expect(capturedChain.clearHandlers).toContain(requireAuthentication);
		});

		it('includes a requirePermissions handler', () => {
			const nonTerminal = capturedChain.clearHandlers.slice(0, -1);
			expect(nonTerminal.length).toBeGreaterThanOrEqual(2);
		});
	});
});

describe('_savePermissionsOverride', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockRequestInfo.ctx.user = { id: 'test-user-id' };
		mockRequestInfo.ctx.permissions = ['permissions:override'];
		mockEnv.KAD_PRODUCTS_ENVIRONMENT = 'development';
		vi.mocked(loadSessionFromRequest).mockResolvedValue({ ...baseSession } as any);
		vi.mocked(saveSession).mockResolvedValue(undefined as any);
	});

	it('saves the permissions override to the session and returns success', async () => {
		const result = await _savePermissionsOverride({ permissions: ['recipes:read', 'recipes:create'] });

		expect(result).toHaveProperty('data');
		if (!('data' in result)) return;
		expect(result.data).toEqual(['recipes:read', 'recipes:create']);
		expect(saveSession).toHaveBeenCalledWith(
			expect.anything(),
			expect.anything(),
			expect.anything(),
			mockRequestInfo.response.headers,
			expect.objectContaining({ permissionsOverride: ['recipes:read', 'recipes:create'] }),
		);
	});

	it('preserves existing session data when saving override', async () => {
		vi.mocked(loadSessionFromRequest).mockResolvedValue({ ...baseSession, someOtherField: 'value' } as any);

		await _savePermissionsOverride({ permissions: ['recipes:read'] });

		expect(saveSession).toHaveBeenCalledWith(
			expect.anything(),
			expect.anything(),
			expect.anything(),
			expect.anything(),
			expect.objectContaining({ someOtherField: 'value', permissionsOverride: ['recipes:read'] }),
		);
	});

	it('returns a validation error for invalid permission strings', async () => {
		const result = await _savePermissionsOverride({ permissions: ['apiKeys:create' as Permission] });

		expect(result).not.toHaveProperty('data');
		if ('data' in result) return;
		expect(toFormErrors(result)).toBeDefined();
		expect(saveSession).not.toHaveBeenCalled();
	});

	it('returns a validation error for an empty permissions array', async () => {
		const result = await _savePermissionsOverride({ permissions: [] });

		expect(result).not.toHaveProperty('data');
		if ('data' in result) return;
		expect(toFormErrors(result)?.fields.permissions).toBeDefined();
		expect(saveSession).not.toHaveBeenCalled();
	});

	it('returns an error when sessions.save throws', async () => {
		vi.mocked(saveSession).mockRejectedValueOnce(new Error('Durable Object unavailable'));

		const result = await _savePermissionsOverride({ permissions: ['recipes:read'] });

		expect(result).not.toHaveProperty('data');
		if ('data' in result) return;
		expect(toFormErrors(result)?.form).toBeDefined();
	});

	// Intentional: saving an override that excludes permissions:override is allowed.
	// This is useful for testing users that lack that permission. The user is effectively
	// locked out of the override UI until they log out and back in, which restores role-based
	// permissions. An "are you sure?" confirmation before saving is a future UX concern.
	it('allows saving an override that excludes permissions:override (intentional self-lockout)', async () => {
		const result = await _savePermissionsOverride({ permissions: ['recipes:read'] });

		expect(result).toHaveProperty('data');
		if (!('data' in result)) return;
		expect(result.data).toEqual(['recipes:read']);
	});

	// sessions.load() returns null — spread of null produces {} which loses userId.
	// Desired behaviour: the action should detect the null session and return an error
	// rather than saving a session stripped of its userId.
	it('returns an error when sessions.load returns null rather than saving a broken session', async () => {
		vi.mocked(loadSessionFromRequest).mockResolvedValue(null as any);

		const result = await _savePermissionsOverride({ permissions: ['recipes:read'] });

		expect(result).not.toHaveProperty('data');
		expect(saveSession).not.toHaveBeenCalled();
	});

	it('passes null as sessionId to saveSession when ctx.session is undefined', async () => {
		mockRequestInfo.ctx.session = undefined;

		await _savePermissionsOverride({ permissions: ['recipes:read'] });

		expect(saveSession).toHaveBeenCalledWith(expect.anything(), expect.anything(), null, expect.anything(), expect.anything());

		mockRequestInfo.ctx.session = { sessionId: 'test-session-id' };
	});
});

describe('_clearPermissionsOverride', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockRequestInfo.ctx.user = { id: 'test-user-id' };
		mockRequestInfo.ctx.permissions = ['permissions:override', 'recipes:read'];
		mockEnv.KAD_PRODUCTS_ENVIRONMENT = 'development';
		vi.mocked(loadSessionFromRequest).mockResolvedValue({
			...baseSession,
			permissionsOverride: ['recipes:read'] as Permission[],
		} as any);
		vi.mocked(saveSession).mockResolvedValue(undefined as any);
	});

	it('removes permissionsOverride from the session and returns success', async () => {
		const result = await _clearPermissionsOverride();

		expect(result).toHaveProperty('data');
		expect(saveSession).toHaveBeenCalledWith(
			expect.anything(),
			expect.anything(),
			expect.anything(),
			mockRequestInfo.response.headers,
			expect.not.objectContaining({ permissionsOverride: expect.anything() }),
		);
	});

	it('returns the role-based permissions from ctx after clearing', async () => {
		mockRequestInfo.ctx.permissions = ['recipes:read', 'recipes:create'];

		const result = await _clearPermissionsOverride();

		expect(result).toHaveProperty('data');
		if (!('data' in result)) return;
		expect(result.data).toEqual(['recipes:read', 'recipes:create']);
	});

	it('returns an error when currentSessionData is null', async () => {
		vi.mocked(loadSessionFromRequest).mockResolvedValue(null as any);

		const result = await _clearPermissionsOverride();

		expect(result).not.toHaveProperty('data');
	});

	it('returns an error when sessions.save throws', async () => {
		vi.mocked(saveSession).mockRejectedValueOnce(new Error('Durable Object unavailable'));

		const result = await _clearPermissionsOverride();

		expect(result).not.toHaveProperty('data');
		if ('data' in result) return;
		expect(toFormErrors(result)?.form).toBeDefined();
	});

	it('handles clearing when no override was active (no permissionsOverride key)', async () => {
		vi.mocked(loadSessionFromRequest).mockResolvedValue({ ...baseSession } as any); // no permissionsOverride

		const result = await _clearPermissionsOverride();

		// Destructuring a missing key is safe; restSessionData won't have permissionsOverride
		expect(result).toHaveProperty('data');
		expect(saveSession).toHaveBeenCalledWith(
			expect.anything(),
			expect.anything(),
			expect.anything(),
			expect.anything(),
			expect.not.objectContaining({ permissionsOverride: expect.anything() }),
		);
	});

	it('passes null as sessionId to saveSession when ctx.session is undefined', async () => {
		mockRequestInfo.ctx.session = undefined;

		await _clearPermissionsOverride();

		expect(saveSession).toHaveBeenCalledWith(expect.anything(), expect.anything(), null, expect.anything(), expect.anything());

		mockRequestInfo.ctx.session = { sessionId: 'test-session-id' };
	});
});
