import { describe, expect, it } from 'vitest';
import corsMiddleware from '../cors';

function makeRequestInfo(method: string, url: string, origin?: string) {
	const headers = new Headers();
	if (origin) headers.set('Origin', origin);
	return {
		request: new Request(url, { method, headers }),
		response: new Response(null),
	} as any;
}

describe('corsMiddleware', () => {
	describe('OPTIONS on allowed path', () => {
		it('returns 204 for OPTIONS on bookmarklet endpoint', () => {
			const result = corsMiddleware(
				makeRequestInfo('OPTIONS', 'https://example.com/api/recipes/imports/scrapes', 'https://www.allrecipes.com'),
			);

			expect(result).toBeInstanceOf(Response);
			expect((result as Response).status).toBe(204);
		});

		it('echoes the Origin header in Access-Control-Allow-Origin', () => {
			const result = corsMiddleware(
				makeRequestInfo('OPTIONS', 'https://example.com/api/recipes/imports/scrapes', 'https://www.allrecipes.com'),
			) as Response;

			expect(result.headers.get('Access-Control-Allow-Origin')).toBe('https://www.allrecipes.com');
		});

		it('sets Access-Control-Allow-Credentials to true', () => {
			const result = corsMiddleware(
				makeRequestInfo('OPTIONS', 'https://example.com/api/recipes/imports/scrapes', 'https://www.allrecipes.com'),
			) as Response;

			expect(result.headers.get('Access-Control-Allow-Credentials')).toBe('true');
		});

		it('sets Access-Control-Allow-Methods', () => {
			const result = corsMiddleware(
				makeRequestInfo('OPTIONS', 'https://example.com/api/recipes/imports/scrapes', 'https://www.allrecipes.com'),
			) as Response;

			expect(result.headers.get('Access-Control-Allow-Methods')).toContain('POST');
			expect(result.headers.get('Access-Control-Allow-Methods')).toContain('OPTIONS');
		});

		it('sets Access-Control-Allow-Headers', () => {
			const result = corsMiddleware(
				makeRequestInfo('OPTIONS', 'https://example.com/api/recipes/imports/scrapes', 'https://www.allrecipes.com'),
			) as Response;

			expect(result.headers.get('Access-Control-Allow-Headers')).toBe('Content-Type, Authorization');
		});
	});

	describe('passes through for non-matching requests', () => {
		it('returns undefined when no Origin header is present', () => {
			const result = corsMiddleware(makeRequestInfo('OPTIONS', 'https://example.com/api/recipes/imports/scrapes'));

			expect(result).toBeUndefined();
		});

		it('passes through for OPTIONS on unlisted path', () => {
			const result = corsMiddleware(makeRequestInfo('OPTIONS', 'https://example.com/api/other', 'https://www.allrecipes.com'));

			expect(result).toBeUndefined();
		});
	});

	describe('non-preflight requests on allowed path', () => {
		it('adds CORS headers for POST on bookmarklet endpoint', () => {
			const info = makeRequestInfo('POST', 'https://example.com/api/recipes/imports/scrapes', 'https://www.allrecipes.com');
			const result = corsMiddleware(info);

			expect(result).toBeUndefined();
			expect(info.response.headers.get('Access-Control-Allow-Origin')).toBe('https://www.allrecipes.com');
		});

		it('adds CORS headers for GET requests', () => {
			const info = makeRequestInfo('GET', 'https://example.com/api/recipes/imports/scrapes', 'https://www.allrecipes.com');
			const result = corsMiddleware(info);

			expect(result).toBeUndefined();
			expect(info.response.headers.get('Access-Control-Allow-Origin')).toBe('https://www.allrecipes.com');
		});

		it('does not include unlisted methods in Access-Control-Allow-Methods', () => {
			const info = makeRequestInfo('DELETE', 'https://example.com/api/recipes/imports/scrapes', 'https://www.allrecipes.com');
			corsMiddleware(info);

			expect(info.response.headers.get('Access-Control-Allow-Methods')).not.toContain('DELETE');
		});
	});
});
