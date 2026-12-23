/// <reference types="@cloudflare/vitest-pool-workers/types" />

import { createNoopLogger, type Logger } from '@kad-products/shed/logger';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createUser, getSeasonById, getSeasons } from '@/repositories';
import { _saveSeason } from '../seasons';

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
	serverAction: (handlers: any[]) => handlers[handlers.length - 1],
	get requestInfo() {
		return mockRequestInfo;
	},
}));

describe('_saveSeason integration', () => {
	let testUserId: string;

	beforeEach(async () => {
		const user = await createUser('testuser', null, mockRequestInfo.ctx.logger);
		testUserId = user.id;
		mockRequestInfo.ctx.user = { id: testUserId };

		vi.clearAllMocks();
	});

	describe('create season', () => {
		it('creates season and persists to database', async () => {
			const data = {
				name: 'Spring Season',
				country: 'USA',
				startMonth: 3,
				endMonth: 5,
			};

			const result = await _saveSeason(data);

			expect(result).toHaveProperty('data');
			if (!('data' in result)) return;
			expect(result.data.id).toBeDefined();

			// Verify it's actually in the database
			if (result.data.id) {
				const season = await getSeasonById(result.data.id, mockRequestInfo.ctx.logger);
				expect(season).toBeDefined();
				expect(season?.name).toBe('Spring Season');
				expect(season?.country).toBe('USA');
				expect(season?.startMonth).toBe(3);
				expect(season?.endMonth).toBe(5);
				expect(season?.createdBy).toBe(testUserId);
			}
		});

		it('validates data before saving', async () => {
			const data = {
				name: 'Test',
				country: 'INVALID',
				startMonth: 1,
				endMonth: 3,
			};

			const result = await _saveSeason(data);

			expect(result).not.toHaveProperty('data');

			// Verify nothing was saved to database
			const seasonData = await getSeasons(mockRequestInfo.ctx.logger);
			expect(seasonData).toHaveLength(0);
		});

		it('saves season with all optional fields', async () => {
			const data = {
				name: 'Full Season',
				country: 'FRA',
				region: 'Provence',
				description: 'Spring season',
				notes: 'Great for lavender',
				startMonth: 4,
				endMonth: 6,
			};

			const result = await _saveSeason(data);

			expect(result).toHaveProperty('data');
			if (!('data' in result)) return;
			expect(result.data.id).toBeDefined();

			if (result.data.id) {
				const season = await getSeasonById(result.data.id, mockRequestInfo.ctx.logger);
				expect(season?.region).toBe('Provence');
				expect(season?.description).toBe('Spring season');
				expect(season?.notes).toBe('Great for lavender');
			}
		});

		it('sets audit fields correctly', async () => {
			const data = {
				name: 'Test',
				country: 'USA',
				startMonth: 1,
				endMonth: 3,
			};

			const result = await _saveSeason(data);

			expect(result).toHaveProperty('data');
			if (!('data' in result)) return;
			expect(result.data.id).toBeDefined();

			if (result.data.id) {
				const season = await getSeasonById(result.data.id, mockRequestInfo.ctx.logger);
				expect(season?.createdBy).toBe(testUserId);
				expect(season?.createdAt).toBeDefined();
				expect(season?.updatedAt).toBeNull();
				expect(season?.deletedAt).toBeNull();
			}
		});

		it('requires authentication', async () => {
			// __saveSeason asserts ctx.user is non-null (enforced by requireAuthentication in the serverAction chain).
			// Calling it directly without a user throws — auth gating is tested in unit tests.
			mockRequestInfo.ctx.user = null;

			const data = {
				name: 'Test',
				country: 'USA',
				startMonth: 1,
				endMonth: 3,
			};

			await expect(_saveSeason(data)).rejects.toThrow();

			// Verify nothing was saved
			const seasonData = await getSeasons(mockRequestInfo.ctx.logger);
			expect(seasonData).toHaveLength(0);
		});
	});

	describe('update season', () => {
		it('updates existing season in database', async () => {
			// First create a season
			const createData = {
				name: 'Original Name',
				country: 'USA',
				startMonth: 1,
				endMonth: 3,
			};

			const createResult = await _saveSeason(createData);

			expect('data' in createResult).toBe(true);
			if (!('data' in createResult)) return;
			expect(createResult.data.id).toBeDefined();

			if (createResult.data.id) {
				const seasonId = createResult.data.id;

				// Now update it
				const updateData = {
					id: seasonId,
					name: 'Updated Name',
					country: 'CAN',
					startMonth: 6,
					endMonth: 8,
				};

				const updateResult = await _saveSeason(updateData);

				expect('data' in updateResult).toBe(true);
				if (!('data' in updateResult)) return;
				expect(updateResult.data.id).toBe(seasonId);

				// Verify the update persisted
				const season = await getSeasonById(seasonId, mockRequestInfo.ctx.logger);
				expect(season?.name).toBe('Updated Name');
				expect(season?.country).toBe('CAN');
				expect(season?.startMonth).toBe(6);
				expect(season?.endMonth).toBe(8);
			}
		});

		it('updates audit fields on update', async () => {
			// Create
			const createData = {
				name: 'Original',
				country: 'USA',
				startMonth: 1,
				endMonth: 3,
			};

			const createResult = await _saveSeason(createData);

			expect('data' in createResult).toBe(true);
			if (!('data' in createResult)) return;
			expect(createResult.data.id).toBeDefined();

			if (createResult.data.id) {
				const seasonId = createResult.data.id;

				// Wait to ensure different timestamp
				await new Promise(resolve => setTimeout(resolve, 10));

				// Update
				const updateData = {
					id: seasonId,
					name: 'Updated',
					country: 'CAN',
					startMonth: 1,
					endMonth: 3,
				};

				await _saveSeason(updateData);

				const season = await getSeasonById(seasonId, mockRequestInfo.ctx.logger);
				expect(season?.createdBy).toBe(testUserId);
				expect(season?.updatedBy).toBe(testUserId);
				expect(season?.updatedAt).toBeDefined();
				expect(season?.updatedAt).not.toBe(season?.createdAt);
			}
		});

		it('preserves fields not being updated', async () => {
			// Create with description
			const createData = {
				name: 'Original',
				description: 'Original description',
				country: 'USA',
				startMonth: 1,
				endMonth: 3,
			};

			const createResult = await _saveSeason(createData);

			expect('data' in createResult).toBe(true);
			if (!('data' in createResult)) return;
			expect(createResult.data.id).toBeDefined();

			if (createResult.data.id) {
				const seasonId = createResult.data.id;

				// Update only name, omit description
				const updateData = {
					id: seasonId,
					name: 'Updated Name',
					country: 'USA',
					startMonth: 1,
					endMonth: 3,
				};

				await _saveSeason(updateData);

				const season = await getSeasonById(seasonId, mockRequestInfo.ctx.logger);
				expect(season?.name).toBe('Updated Name');
				expect(season?.description).toBe('Original description');
			}
		});
	});

	describe('data integrity', () => {
		it('handles concurrent creates', async () => {
			// Create multiple seasons simultaneously
			const promises = Array.from({ length: 5 }, (_, i) => {
				const data = {
					name: `Season ${i}`,
					country: 'USA',
					startMonth: 1,
					endMonth: 3,
				};

				return _saveSeason(data);
			});

			const results = await Promise.all(promises);

			// All should succeed
			expect(results.every(r => 'data' in r)).toBe(true);

			// All should have unique IDs
			const ids = results.map(r => ('data' in r ? r.data.id : undefined)).filter(Boolean);
			const uniqueIds = new Set(ids);
			expect(uniqueIds.size).toBe(5);
		});
	});
});
