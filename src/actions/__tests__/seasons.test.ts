import { createNoopLogger, type Logger } from '@kad-products/shed/logger';
import { toFormErrors } from '@kad-products/shed/response';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockEnv = vi.hoisted(() => ({ KAD_PRODUCTS_ENVIRONMENT: 'development' as string }));
const capturedChain = vi.hoisted(() => ({ handlers: [] as unknown[] }));

// Mock repositories
vi.mock('@/repositories', () => ({
	createSeason: vi.fn(),
	updateSeason: vi.fn(),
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

// Mock rwsdk/worker
const mockRequestInfo: MockRequestInfo = {
	ctx: {
		user: {
			id: 'test-user-id',
		},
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
import { createSeason, updateSeason } from '@/repositories';
import type { SeasonWriteInput } from '@/types';
import { _saveSeason } from '../seasons';

describe('saveSeason', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockRequestInfo.ctx.user = { id: 'test-user-id' };
		mockEnv.KAD_PRODUCTS_ENVIRONMENT = 'development';

		// Set default mock returns
		vi.mocked(createSeason).mockResolvedValue({ id: 'mock-season-id' } as any);
		vi.mocked(updateSeason).mockResolvedValue({ id: 'mock-season-id' } as any);
	});

	describe('authentication', () => {
		it('includes requireAuthentication in the serverAction chain', () => {
			expect(capturedChain.handlers).toContain(requireAuthentication);
		});
	});

	describe('create season', () => {
		it('creates season with valid data', async () => {
			const data = {
				name: 'Spring Season',
				country: 'USA',
				startMonth: 3,
				endMonth: 5,
			};

			const result = await _saveSeason(data);

			expect(result).toHaveProperty('data');
			expect(createSeason).toHaveBeenCalledTimes(1);
			expect(createSeason).toHaveBeenCalledWith(
				expect.objectContaining({
					name: 'Spring Season',
					country: 'USA',
					startMonth: 3,
					endMonth: 5,
				}),
				'test-user-id',
				expect.anything(),
			);
		});

		it('validates required fields', async () => {
			const data = {} as SeasonWriteInput;

			const result = await _saveSeason(data);

			expect(result).not.toHaveProperty('data');
			if ('data' in result) return;
			expect(toFormErrors(result)).toBeDefined();
			expect(createSeason).not.toHaveBeenCalled();
		});

		it('validates country code format', async () => {
			const data = {
				name: 'Test',
				country: 'US', // Must be 3 letters
				startMonth: 1,
				endMonth: 3,
			};

			const result = await _saveSeason(data);

			expect(result).not.toHaveProperty('data');
			if ('data' in result) return;
			expect(toFormErrors(result)?.fields.country).toBeDefined();
		});

		it('validates invalid country code', async () => {
			const data = {
				name: 'Test',
				country: 'ZZ', // Not a real country
				startMonth: 1,
				endMonth: 3,
			};

			const result = await _saveSeason(data);

			expect(result).not.toHaveProperty('data');
			if ('data' in result) return;
			expect(toFormErrors(result)?.fields.country).toBeDefined();
		});

		it('validates month range minimum', async () => {
			const data = {
				name: 'Test',
				country: 'USA',
				startMonth: 0, // Too low
				endMonth: 3,
			};

			const result = await _saveSeason(data);

			expect(result).not.toHaveProperty('data');
			if ('data' in result) return;
			expect(toFormErrors(result)?.fields.startMonth).toBeDefined();
		});

		it('validates month range maximum', async () => {
			const data = {
				name: 'Test',
				country: 'USA',
				startMonth: 1,
				endMonth: 13, // Too high
			};

			const result = await _saveSeason(data);

			expect(result).not.toHaveProperty('data');
			if ('data' in result) return;
			expect(toFormErrors(result)?.fields.endMonth).toBeDefined();
		});

		it('handles repository errors gracefully', async () => {
			vi.mocked(createSeason).mockRejectedValueOnce(new Error('Database error'));
			mockEnv.KAD_PRODUCTS_ENVIRONMENT = 'production';
			const data = {
				name: 'Test',
				country: 'USA',
				startMonth: 1,
				endMonth: 3,
			};

			const result = await _saveSeason(data);

			expect(result).not.toHaveProperty('data');
			if ('data' in result) return;
			expect(toFormErrors(result)?.form).toBeDefined();
			expect(toFormErrors(result)?.form).toContain('Failed to save season');
		});

		it('accepts optional fields', async () => {
			const data = {
				name: 'Minimal Season',
				country: 'CAN',
				startMonth: 6,
				endMonth: 8,
			};

			const result = await _saveSeason(data);

			expect(result).toHaveProperty('data');
		});

		it('accepts season with all optional fields', async () => {
			const data = {
				name: 'Full Season',
				country: 'FRA',
				region: 'Provence',
				startMonth: 4,
				endMonth: 6,
				description: 'Spring in Provence',
				notes: 'Great for lavender',
			};

			const result = await _saveSeason(data);

			expect(result).toHaveProperty('data');
			expect(createSeason).toHaveBeenCalledWith(
				expect.objectContaining({
					description: 'Spring in Provence',
					region: 'Provence',
					notes: 'Great for lavender',
				}),
				'test-user-id',
				expect.anything(),
			);
		});

		it('hides error details in production', async () => {
			vi.mocked(createSeason).mockRejectedValueOnce(new Error('Connection failed: postgres://user:password@db.internal'));
			mockEnv.KAD_PRODUCTS_ENVIRONMENT = 'production';
			const data = {
				name: 'Test',
				country: 'USA',
				startMonth: 1,
				endMonth: 3,
			};

			const result = await _saveSeason(data);

			if ('data' in result) return;
			expect(toFormErrors(result)?.form).toBe('Failed to save season');
			expect(toFormErrors(result)?.form).not.toContain('postgres://');
			expect(toFormErrors(result)?.form).not.toContain('password');
		});
	});

	describe('update season', () => {
		it('updates season with valid data', async () => {
			const seasonId = randomUUID();
			const data = {
				id: seasonId,
				name: 'Updated Season',
				country: 'CAN',
				startMonth: 6,
				endMonth: 8,
			};

			const result = await _saveSeason(data);

			expect(result).toHaveProperty('data');
			expect(updateSeason).toHaveBeenCalledTimes(1);
			expect(updateSeason).toHaveBeenCalledWith(
				seasonId,
				expect.objectContaining({
					name: 'Updated Season',
					country: 'CAN',
					startMonth: 6,
					endMonth: 8,
				}),
				'test-user-id',
				expect.anything(),
			);
		});

		it('handles update repository errors', async () => {
			vi.mocked(updateSeason).mockRejectedValueOnce(new Error('Update failed'));

			const data = {
				id: randomUUID(),
				name: 'Test',
				country: 'USA',
				startMonth: 1,
				endMonth: 3,
			};

			const result = await _saveSeason(data);

			expect(result).not.toHaveProperty('data');
			if ('data' in result) return;
			expect(toFormErrors(result)?.form).toBeDefined();
		});
	});
});
