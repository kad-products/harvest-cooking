import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockEnv = vi.hoisted(() => ({ KAD_PRODUCTS_ENVIRONMENT: 'development' as string }));
vi.mock('cloudflare:workers', () => ({ env: mockEnv }));

import { RzAccessError, RzStepError } from '@/classes';
import { apiErrorResponse } from '../utils';

describe('apiErrorResponse', () => {
	beforeEach(() => {
		mockEnv.KAD_PRODUCTS_ENVIRONMENT = 'development';
	});

	describe('RzAccessError', () => {
		it('returns the error message and status code', async () => {
			const err = new RzAccessError(403, 'Forbidden');
			const response = apiErrorResponse(err);
			const body = await response.json();

			expect(response.status).toBe(403);
			expect(body).toEqual({ success: false, error: 'Forbidden' });
		});
	});

	describe('RzStepError', () => {
		it('returns devMessage and status code in development', async () => {
			const err = new RzStepError(400, 'Something went wrong', 'Detailed dev error');
			const response = apiErrorResponse(err);
			const body = await response.json();

			expect(response.status).toBe(400);
			expect(body).toEqual({ success: false, error: 'Detailed dev error' });
		});

		it('includes cause in development when the error has one', async () => {
			const cause = { code: 'DB_TIMEOUT', detail: 'connection timed out' };
			const err = new RzStepError(500, 'Something went wrong', 'DB error', false, cause);
			const response = apiErrorResponse(err);
			const body = (await response.json()) as Record<string, unknown>;

			expect(response.status).toBe(500);
			expect(body.cause).toEqual(cause);
		});

		it('returns publicMessage in production', async () => {
			mockEnv.KAD_PRODUCTS_ENVIRONMENT = 'production';
			const err = new RzStepError(400, 'Something went wrong', 'Detailed dev error');
			const response = apiErrorResponse(err);
			const body = await response.json();

			expect(response.status).toBe(400);
			expect(body).toEqual({ success: false, error: 'Something went wrong' });
		});

		it('serializes Error cause as name + message in development', async () => {
			const err = new RzStepError(500, 'Something went wrong', 'DB error', false, new Error('connection refused'));
			const response = apiErrorResponse(err);
			const body = (await response.json()) as Record<string, unknown>;

			expect(body.cause).toEqual({ name: 'Error', message: 'connection refused' });
		});

		it('recursively serializes nested error causes', async () => {
			const rootCause = new Error('UNIQUE constraint failed: recipes.source');
			const wrappedCause = new Error('Failed query: insert into ...', { cause: rootCause });
			const err = new RzStepError(500, 'Something went wrong', 'DB error', false, wrappedCause);
			const response = apiErrorResponse(err);
			const body = (await response.json()) as Record<string, unknown>;

			expect(body.cause).toEqual({
				name: 'Error',
				message: 'Failed query: insert into ...',
				cause: { name: 'Error', message: 'UNIQUE constraint failed: recipes.source' },
			});
		});

		it('does not include cause in production even when the error has one', async () => {
			mockEnv.KAD_PRODUCTS_ENVIRONMENT = 'production';
			const err = new RzStepError(500, 'Something went wrong', 'DB error', false, new Error('original'));
			const response = apiErrorResponse(err);
			const body = (await response.json()) as Record<string, unknown>;

			expect(body.cause).toBeUndefined();
		});
	});

	describe('unexpected errors', () => {
		it('returns 500 with the error message in development', async () => {
			const err = new Error('Unexpected failure');
			const response = apiErrorResponse(err);
			const body = await response.json();

			expect(response.status).toBe(500);
			expect(body).toEqual({ success: false, error: 'Unexpected failure' });
		});

		it('includes cause chain for unexpected errors in development', async () => {
			const root = new Error('SQLITE_ERROR: LIKE or GLOB pattern too complex');
			const wrapper = new Error('Failed query: select ...', { cause: root });
			const response = apiErrorResponse(wrapper);
			const body = (await response.json()) as Record<string, unknown>;

			expect(response.status).toBe(500);
			expect(body.error).toBe('Failed query: select ...');
			expect(body.cause).toEqual({ name: 'Error', message: 'SQLITE_ERROR: LIKE or GLOB pattern too complex' });
		});

		it('does not include cause for unexpected errors in production', async () => {
			mockEnv.KAD_PRODUCTS_ENVIRONMENT = 'production';
			const root = new Error('SQLITE_ERROR');
			const wrapper = new Error('Failed query', { cause: root });
			const response = apiErrorResponse(wrapper, 'Something failed');
			const body = (await response.json()) as Record<string, unknown>;

			expect(body.cause).toBeUndefined();
		});

		it('returns 500 with fallback message in production', async () => {
			mockEnv.KAD_PRODUCTS_ENVIRONMENT = 'production';
			const response = apiErrorResponse(new Error('Internal details'), 'Something failed');
			const body = await response.json();

			expect(response.status).toBe(500);
			expect(body).toEqual({ success: false, error: 'Something failed' });
		});

		it('handles non-Error thrown values in development', async () => {
			const response = apiErrorResponse('a plain string error');
			const body = await response.json();

			expect(response.status).toBe(500);
			expect(body).toEqual({ success: false, error: 'An unexpected error occurred' });
		});
	});
});
