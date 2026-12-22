import { StepError } from '@kad-products/shed/errors';
import type { RecipeScrapeSource } from '@/types';

export async function parseBodyJson(request: Request): Promise<RecipeScrapeSource> {
	let body: unknown;
	try {
		body = await request.json();
	} catch (err) {
		throw new StepError(400, 'Invalid JSON body', 'Request body could not be parsed as JSON', false, err);
	}

	return body as RecipeScrapeSource;
}
