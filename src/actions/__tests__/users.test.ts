import { createNoopLogger, type Logger } from '@kad-products/shed/logger';
import { toFormErrors } from '@kad-products/shed/response';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockEnv = vi.hoisted(() => ({ KAD_PRODUCTS_ENVIRONMENT: 'development' as string }));

vi.mock('@/repositories', () => ({
	updateUser: vi.fn(),
	getUserByUsername: vi.fn(),
}));

vi.mock('cloudflare:workers', () => ({
	env: mockEnv,
}));

interface MockRequestInfo {
	ctx: {
		user: { id: string } | null;
		logger: Logger;
	};
}

const mockRequestInfo: MockRequestInfo = {
	ctx: {
		user: { id: 'test-user-id' },
		logger: createNoopLogger(),
	},
};

vi.mock('rwsdk/worker', () => ({
	serverAction: (handlers: unknown[]) => (Array.isArray(handlers) ? handlers[handlers.length - 1] : handlers),
	get requestInfo() {
		return mockRequestInfo;
	},
}));

import { randomUUID } from 'node:crypto';
import { getUserByUsername, updateUser } from '@/repositories';
import type { UserAdminEditInput, UserDBRead, UserIdentificationFormInput } from '@/types';
import { _saveUser, _userIdentification } from '../users';

const mockUser = { id: randomUUID(), username: 'testuser', role: 'BASIC' as const } as unknown as UserDBRead;
const validInput: UserAdminEditInput = { id: mockUser.id, username: 'testuser', role: 'ADMIN' };

describe('_saveUser', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockRequestInfo.ctx.user = { id: 'test-user-id' };
		mockEnv.KAD_PRODUCTS_ENVIRONMENT = 'development';
		vi.mocked(updateUser).mockResolvedValue(mockUser);
	});

	it('updates username and role and returns success', async () => {
		const result = await _saveUser(validInput);

		expect(updateUser).toHaveBeenCalledWith(
			mockUser.id,
			{ username: 'testuser', role: 'ADMIN' },
			'test-user-id',
			expect.anything(),
		);
		expect(result).toHaveProperty('data');
	});

	it('returns field errors when id is invalid', async () => {
		const result = await _saveUser({ ...validInput, id: 'not-a-uuid' });

		expect(result).not.toHaveProperty('data');
		if ('data' in result) return;
		expect(toFormErrors(result)?.fields.id).toBeDefined();
		expect(updateUser).not.toHaveBeenCalled();
	});

	it('returns field errors when role is invalid', async () => {
		const result = await _saveUser({ ...validInput, role: 'SUPERUSER' as UserAdminEditInput['role'] });

		expect(result).not.toHaveProperty('data');
		if ('data' in result) return;
		expect(toFormErrors(result)?.fields.role).toBeDefined();
		expect(updateUser).not.toHaveBeenCalled();
	});

	it('returns field errors when username is empty', async () => {
		const result = await _saveUser({ ...validInput, username: '' });

		expect(result).not.toHaveProperty('data');
		if ('data' in result) return;
		expect(toFormErrors(result)?.fields.username).toBeDefined();
		expect(updateUser).not.toHaveBeenCalled();
	});

	it('returns a username field error when the username is already taken', async () => {
		vi.mocked(updateUser).mockRejectedValue(new Error('UNIQUE constraint failed: users.username'));

		const result = await _saveUser(validInput);

		expect(result).not.toHaveProperty('data');
		if ('data' in result) return;
		expect(toFormErrors(result)?.fields.username).toBe('Username is already taken');
	});

	it('returns error in dev when repository throws unexpectedly', async () => {
		vi.mocked(updateUser).mockRejectedValue(new Error('DB error'));

		const result = await _saveUser(validInput);

		expect(result).not.toHaveProperty('data');
		if ('data' in result) return;
		expect(toFormErrors(result)?.form).toBe('Failed to save user');
	});

	it('returns generic message in production when repository throws unexpectedly', async () => {
		mockEnv.KAD_PRODUCTS_ENVIRONMENT = 'production';
		vi.mocked(updateUser).mockRejectedValue(new Error('DB error'));

		const result = await _saveUser(validInput);

		expect(result).not.toHaveProperty('data');
		if ('data' in result) return;
		expect(toFormErrors(result)?.form).toBe('Failed to save user');
	});
});

const validIdentificationInput: UserIdentificationFormInput = { username: 'testuser' };

describe('_userIdentification', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockEnv.KAD_PRODUCTS_ENVIRONMENT = 'development';
		vi.mocked(getUserByUsername).mockResolvedValue(mockUser);
	});

	it('returns validation failure when username is empty', async () => {
		const result = await _userIdentification({ username: '' }, undefined);

		expect(result).not.toHaveProperty('data');
		expect(toFormErrors(result)?.fields.username).toBeDefined();
		expect(getUserByUsername).not.toHaveBeenCalled();
	});

	it('returns success when user is found and submitAction is not register', async () => {
		const result = await _userIdentification(validIdentificationInput, undefined);

		expect(result).toHaveProperty('data');
	});

	it('returns failure when user is not found and submitAction is not register', async () => {
		vi.mocked(getUserByUsername).mockRejectedValue(new Error('User not found'));

		const result = await _userIdentification(validIdentificationInput, undefined);

		expect(result).not.toHaveProperty('data');
		expect(toFormErrors(result)?.form).toBe('Username not found');
	});

	it('returns failure when submitAction is register and user already exists', async () => {
		const result = await _userIdentification(validIdentificationInput, 'register');

		expect(result).not.toHaveProperty('data');
		expect(toFormErrors(result)?.form).toBe('Username already in use');
	});

	it('returns failure when submitAction is register and user is not found', async () => {
		vi.mocked(getUserByUsername).mockRejectedValue(new Error('User not found'));

		const result = await _userIdentification(validIdentificationInput, 'register');

		expect(result).not.toHaveProperty('data');
		expect(toFormErrors(result)?.form).toBe('Username not found');
	});
});
