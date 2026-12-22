import { createNoopLogger, type Logger } from '@kad-products/shed/logger';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RecipeDBRead } from '@/types';

vi.mock('@/repositories', () => ({
	getRecipes: vi.fn(),
}));

vi.mock('@/interrupters', () => ({
	requireAuthentication: vi.fn(),
	requirePermissions: vi.fn(() => vi.fn()),
}));

import { requireAuthentication } from '@/interrupters';
import { getRecipes } from '@/repositories';
import handler, { _postHandler } from '../search';

const mockRecipe = { id: '00000000-0000-0000-0000-000000000001', title: 'Test Recipe' } as unknown as RecipeDBRead;

function makeJsonRequest(body: Record<string, unknown> = {}): Request {
	return new Request('https://example.com/api/recipes/search', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(body),
	});
}

describe('_postHandler', () => {
	let ctx: { logger: Logger };

	beforeEach(() => {
		vi.clearAllMocks();
		ctx = { logger: createNoopLogger() };
	});

	describe('happy path', () => {
		it('returns 200 with the recipes from getRecipes', async () => {
			vi.mocked(getRecipes).mockResolvedValue([mockRecipe]);
			const request = makeJsonRequest({ source: 'example.com' });

			const response = await _postHandler({ request, ctx } as any);

			expect(response.status).toBe(200);
			const body = (await response.json()) as any;
			expect(body.success).toBe(true);
			expect(body.data).toHaveLength(1);
			expect(body.data[0].id).toBe(mockRecipe.id);
		});

		it('passes source from the request body to getRecipes', async () => {
			vi.mocked(getRecipes).mockResolvedValue([]);
			const request = makeJsonRequest({ source: 'example.com' });

			await _postHandler({ request, ctx } as any);

			expect(getRecipes).toHaveBeenCalledWith({ source: 'example.com' }, 10, 0, ctx.logger);
		});

		it('passes undefined source when omitted from the request body', async () => {
			vi.mocked(getRecipes).mockResolvedValue([]);
			const request = makeJsonRequest({});

			await _postHandler({ request, ctx } as any);

			expect(getRecipes).toHaveBeenCalledWith({ source: undefined }, 10, 0, ctx.logger);
		});

		it('returns an empty array when no recipes match', async () => {
			vi.mocked(getRecipes).mockResolvedValue([]);
			const request = makeJsonRequest({ source: 'noresults.com' });

			const response = await _postHandler({ request, ctx } as any);

			const body = (await response.json()) as any;
			expect(body.data).toEqual([]);
		});
	});

	describe('error handling', () => {
		it('returns 500 when getRecipes throws', async () => {
			vi.mocked(getRecipes).mockRejectedValue(new Error('DB unavailable'));
			const request = makeJsonRequest({ source: 'example.com' });

			const response = await _postHandler({ request, ctx } as any);

			expect(response.status).toBe(500);
			const body = (await response.json()) as any;
			expect(body.success).toBe(false);
		});

		it('returns 500 when request.json() throws', async () => {
			const badRequest = new Request('https://example.com/api/recipes/search', {
				method: 'POST',
				body: 'not-json',
			});

			const response = await _postHandler({ request: badRequest, ctx } as any);

			expect(response.status).toBe(500);
		});
	});

	describe('route handler', () => {
		it('handler chain ends with _postHandler', () => {
			expect(handler.post[handler.post.length - 1]).toBe(_postHandler);
		});

		it('includes requireAuthentication in the chain', () => {
			expect(handler.post).toContain(requireAuthentication);
		});

		it('handler chain has 3 handlers (auth, permission, handler)', () => {
			expect(handler.post).toHaveLength(3);
		});
	});
});
