import { createNoopLogger, type Logger } from '@kad-products/shed/logger';
import { toFormErrors } from '@kad-products/shed/response';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockEnv = vi.hoisted(() => ({ KAD_PRODUCTS_ENVIRONMENT: 'development' as string }));
const capturedChain = vi.hoisted(() => ({ handlers: [] as unknown[] }));

// Mock repositories
vi.mock('@/repositories', () => ({
	createApiKey: vi.fn(),
	updateApiKey: vi.fn(),
}));

// Mock env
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
		user: {
			id: randomUUID(),
		},
		logger: createNoopLogger(),
	},
};

vi.mock('rwsdk/worker', () => ({
	get requestInfo() {
		return mockRequestInfo;
	},
	serverAction: (handlers: unknown[]) => {
		capturedChain.handlers = handlers;
		return handlers[handlers.length - 1];
	},
}));

import { randomUUID } from 'node:crypto';
import { requireAuthentication } from '@/interrupters';
import { createApiKey, updateApiKey } from '@/repositories';
import type { ApiKeyFormInput } from '@/types';
import { _saveApiKey } from '../api-keys';

const baseApiKeyData: Pick<ApiKeyFormInput, 'name' | 'userId' | 'permissions' | 'revokeAt'> = {
	name: 'Test API Key',
	userId: randomUUID(),
	permissions: ['recipes:upload'],
	revokeAt: '2030-01-01',
};

const mockApiKey = {
	id: 'mock-api-key-id',
	...baseApiKeyData,
	apiKey: 'hv_std_abc123',
	createdAt: new Date().toISOString(),
	updatedAt: null,
	deletedAt: null,
};

describe('_saveApiKey', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockRequestInfo.ctx.user = { id: 'test-user-id' };
		mockEnv.KAD_PRODUCTS_ENVIRONMENT = 'development';

		vi.mocked(createApiKey).mockResolvedValue(mockApiKey as any);
		vi.mocked(updateApiKey).mockResolvedValue(mockApiKey as any);
	});

	describe('authentication', () => {
		it('includes requireAuthentication in the serverAction chain', () => {
			expect(capturedChain.handlers).toContain(requireAuthentication);
		});
	});

	describe('create api key', () => {
		it('creates api key with valid data', async () => {
			const result = await _saveApiKey(baseApiKeyData);

			expect(result).toHaveProperty('data');
			expect(createApiKey).toHaveBeenCalledTimes(1);
			expect(createApiKey).toHaveBeenCalledWith(
				expect.objectContaining({
					name: 'Test API Key',
					permissions: ['recipes:upload'],
				}),
				'test-user-id',
				expect.anything(),
			);
		});

		it('validates required fields', async () => {
			const result = await _saveApiKey({} as any);

			expect(result).not.toHaveProperty('data');
			if ('data' in result) return;
			expect(toFormErrors(result)).toBeDefined();
			expect(createApiKey).not.toHaveBeenCalled();
		});

		it('creates api key with multiple permissions', async () => {
			const result = await _saveApiKey({
				...baseApiKeyData,
				permissions: ['recipes:upload', 'recipes:read'],
			});

			expect(result).toHaveProperty('data');
			expect(createApiKey).toHaveBeenCalledWith(
				expect.objectContaining({ permissions: ['recipes:upload', 'recipes:read'] }),
				'test-user-id',
				expect.anything(),
			);
		});

		it('handles repository errors gracefully', async () => {
			vi.mocked(createApiKey).mockRejectedValueOnce(new Error('Database error'));

			const result = await _saveApiKey(baseApiKeyData);

			expect(result).not.toHaveProperty('data');
			if ('data' in result) return;
			expect(toFormErrors(result)?.form).toBeDefined();
		});

		it('hides error details in non-development environments', async () => {
			vi.mocked(createApiKey).mockRejectedValueOnce(new Error('Connection failed: postgres://user:password@db.internal'));
			mockEnv.KAD_PRODUCTS_ENVIRONMENT = 'production';
			const result = await _saveApiKey(baseApiKeyData);

			if ('data' in result) return;
			expect(toFormErrors(result)?.form).toBe('Failed to save item');
			expect(toFormErrors(result)?.form).not.toContain('postgres://');
			expect(toFormErrors(result)?.form).not.toContain('password');
		});

		it('returns created api key on success', async () => {
			const result = await _saveApiKey(baseApiKeyData);

			expect(result).toHaveProperty('data');
			if (!('data' in result)) return;
			expect(result.data).toMatchObject({ id: 'mock-api-key-id' });
		});
	});

	describe('update api key', () => {
		it('updates api key with valid data', async () => {
			const apiKeyId = randomUUID();
			const data = { ...baseApiKeyData, id: apiKeyId };

			const result = await _saveApiKey(data);

			expect(result).toHaveProperty('data');
			expect(updateApiKey).toHaveBeenCalledTimes(1);
			expect(updateApiKey).toHaveBeenCalledWith(
				apiKeyId,
				expect.objectContaining({
					name: 'Test API Key',
					permissions: ['recipes:upload'],
				}),
				'test-user-id',
				expect.anything(),
			);
		});

		it('does not call createApiKey when updating', async () => {
			const data = { ...baseApiKeyData, id: randomUUID() };

			await _saveApiKey(data);

			expect(createApiKey).not.toHaveBeenCalled();
		});

		it('updates permissions', async () => {
			const data = {
				...baseApiKeyData,
				id: randomUUID(),
				permissions: ['recipes:upload', 'recipes:read'] as ApiKeyFormInput['permissions'],
			};

			const result = await _saveApiKey(data);

			expect(result).toHaveProperty('data');
			expect(updateApiKey).toHaveBeenCalledWith(
				data.id,
				expect.objectContaining({ permissions: ['recipes:upload', 'recipes:read'] }),
				'test-user-id',
				expect.anything(),
			);
		});

		it('handles update repository errors', async () => {
			vi.mocked(updateApiKey).mockRejectedValueOnce(new Error('Update failed'));

			const result = await _saveApiKey({ ...baseApiKeyData, id: randomUUID() });

			expect(result).not.toHaveProperty('data');
			if ('data' in result) return;
			expect(toFormErrors(result)?.form).toBeDefined();
		});

		it('returns updated api key on success', async () => {
			const result = await _saveApiKey({ ...baseApiKeyData, id: randomUUID() });

			expect(result).toHaveProperty('data');
			if (!('data' in result)) return;
			expect(result.data).toMatchObject({ id: 'mock-api-key-id' });
		});
	});
});
