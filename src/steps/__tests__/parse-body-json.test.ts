import { StepError } from '@kad-products/shed/errors';
import { describe, expect, it } from 'vitest';
import { parseBodyJson } from '@/steps';

describe('parseBodyJson', () => {
	it('returns the parsed JSON body', async () => {
		const payload = { url: 'https://example.com/recipe', jsonld: [{ '@type': 'Recipe' }] };
		const request = new Request('https://example.com', {
			method: 'POST',
			body: JSON.stringify(payload),
			headers: { 'Content-Type': 'application/json' },
		});

		const result = await parseBodyJson(request);

		expect(result).toEqual(payload);
	});

	it('throws StepError 400 when body is not valid JSON', async () => {
		const request = new Request('https://example.com', {
			method: 'POST',
			body: 'not json at all',
			headers: { 'Content-Type': 'application/json' },
		});

		await expect(parseBodyJson(request)).rejects.toThrow(StepError);
		await expect(parseBodyJson(request)).rejects.toMatchObject({ code: 400 });
	});

	it('throws StepError 400 when request.json() throws a non-Error value', async () => {
		const request = {
			json: async () => {
				throw 'plain string error';
			},
		} as unknown as Request;

		await expect(parseBodyJson(request)).rejects.toThrow(StepError);
		await expect(parseBodyJson(request)).rejects.toMatchObject({ code: 400 });
	});
});
