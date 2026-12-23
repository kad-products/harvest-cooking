import { createNoopLogger, type Logger } from '@kad-products/shed/logger';
import { toFormErrors } from '@kad-products/shed/response';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockEnv = vi.hoisted(() => ({ KAD_PRODUCTS_ENVIRONMENT: 'development' as string }));
const capturedChain = vi.hoisted(() => ({ handlers: [] as unknown[] }));

vi.mock('@/repositories', () => ({
	createIngredient: vi.fn(),
	updateIngredient: vi.fn(),
	normalizeApostrophes: vi.fn(),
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
	serverAction: (handlers: unknown[]) => {
		capturedChain.handlers = handlers;
		return Array.isArray(handlers) ? handlers[handlers.length - 1] : handlers;
	},
	get requestInfo() {
		return mockRequestInfo;
	},
}));

import { randomUUID } from 'node:crypto';
import { requireAuthentication } from '@/interrupters';
import { createIngredient, updateIngredient } from '@/repositories';
import { _saveIngredient } from '../ingredients';

const mockIngredient = {
	id: 'mock-ingredient-id',
	name: 'Tomato',
	description: null,
	createdAt: new Date().toISOString(),
	updatedAt: null,
	deletedAt: null,
	createdBy: 'test-user-id',
	updatedBy: null,
	deletedBy: null,
};

describe('_saveIngredient', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockRequestInfo.ctx.user = { id: 'test-user-id' };
		mockEnv.KAD_PRODUCTS_ENVIRONMENT = 'development';

		vi.mocked(createIngredient).mockResolvedValue(mockIngredient as any);
		vi.mocked(updateIngredient).mockResolvedValue(mockIngredient as any);
	});

	describe('authentication', () => {
		it('includes requireAuthentication in the serverAction chain', () => {
			expect(capturedChain.handlers).toContain(requireAuthentication);
		});
	});

	describe('create ingredient', () => {
		it('creates ingredient with a valid name', async () => {
			const result = await _saveIngredient({ name: 'Tomato' });

			expect(result).toHaveProperty('data');
			expect(createIngredient).toHaveBeenCalledTimes(1);
			expect(createIngredient).toHaveBeenCalledWith({ name: 'Tomato' }, 'test-user-id', expect.anything());
		});

		it('returns the created ingredient', async () => {
			const result = await _saveIngredient({ name: 'Tomato' });

			expect(result).toHaveProperty('data');
			if (!('data' in result)) return;
			expect(result.data).toMatchObject({ id: 'mock-ingredient-id', name: 'Tomato' });
		});

		it('does not call updateIngredient when no id is provided', async () => {
			await _saveIngredient({ name: 'Tomato' });

			expect(updateIngredient).not.toHaveBeenCalled();
		});

		it('returns a validation error when name is empty', async () => {
			const result = await _saveIngredient({ name: '' });

			expect(result).not.toHaveProperty('data');
			if ('data' in result) return;
			expect(toFormErrors(result)?.fields.name).toBeDefined();
			expect(createIngredient).not.toHaveBeenCalled();
		});

		it('returns a validation error when name is missing', async () => {
			const result = await _saveIngredient({} as any);

			expect(result).not.toHaveProperty('data');
			if ('data' in result) return;
			expect(toFormErrors(result)?.fields.name).toBeDefined();
			expect(createIngredient).not.toHaveBeenCalled();
		});

		it('handles repository errors gracefully', async () => {
			vi.mocked(createIngredient).mockRejectedValueOnce(new Error('Database error'));

			const result = await _saveIngredient({ name: 'Tomato' });

			expect(result).not.toHaveProperty('data');
			if ('data' in result) return;
			expect(toFormErrors(result)?.form).toBeDefined();
		});

		it('hides error details in production', async () => {
			vi.mocked(createIngredient).mockRejectedValueOnce(new Error('Connection failed: postgres://user:password@db.internal'));
			mockEnv.KAD_PRODUCTS_ENVIRONMENT = 'production';

			const result = await _saveIngredient({ name: 'Tomato' });

			if ('data' in result) return;
			expect(toFormErrors(result)?.form).toBe('Failed to add ingredient');
			expect(toFormErrors(result)?.form).not.toContain('postgres://');
			expect(toFormErrors(result)?.form).not.toContain('password');
		});
	});

	describe('update ingredient', () => {
		it('updates ingredient when a valid id is provided', async () => {
			const ingredientId = randomUUID();

			const result = await _saveIngredient({ id: ingredientId, name: 'Updated Tomato' });

			expect(result).toHaveProperty('data');
			expect(updateIngredient).toHaveBeenCalledTimes(1);
			expect(updateIngredient).toHaveBeenCalledWith(
				ingredientId,
				expect.objectContaining({ name: 'Updated Tomato' }),
				'test-user-id',
				expect.anything(),
			);
		});

		it('returns the updated ingredient', async () => {
			const result = await _saveIngredient({ id: randomUUID(), name: 'Updated Tomato' });

			expect(result).toHaveProperty('data');
			if (!('data' in result)) return;
			expect(result.data).toMatchObject({ id: 'mock-ingredient-id' });
		});

		it('does not call createIngredient when an id is provided', async () => {
			await _saveIngredient({ id: randomUUID(), name: 'Updated Tomato' });

			expect(createIngredient).not.toHaveBeenCalled();
		});

		it('passes description through on update', async () => {
			const ingredientId = randomUUID();

			await _saveIngredient({ id: ingredientId, name: 'Tomato', description: 'A red fruit' });

			expect(updateIngredient).toHaveBeenCalledWith(
				ingredientId,
				expect.objectContaining({ description: 'A red fruit' }),
				'test-user-id',
				expect.anything(),
			);
		});

		it('handles repository errors on update gracefully', async () => {
			vi.mocked(updateIngredient).mockRejectedValueOnce(new Error('Update failed'));

			const result = await _saveIngredient({ id: randomUUID(), name: 'Updated Tomato' });

			expect(result).not.toHaveProperty('data');
			if ('data' in result) return;
			expect(toFormErrors(result)?.form).toBeDefined();
		});

		it('returns a validation error when id is not a valid UUID', async () => {
			const result = await _saveIngredient({ id: 'not-a-uuid', name: 'Tomato' });

			expect(result).not.toHaveProperty('data');
			if ('data' in result) return;
			expect(toFormErrors(result)?.fields.id).toBeDefined();
			expect(updateIngredient).not.toHaveBeenCalled();
		});
	});
});
