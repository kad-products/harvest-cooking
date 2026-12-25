import { env } from 'cloudflare:workers';
import { clearSession } from '@kad-products/shed/browser-sessions';
import type { RequestInfo } from 'rwsdk/worker';

export default async function Pages__auth__logout({ request }: RequestInfo): Promise<Response> {
	const headers = new Headers();
	await clearSession(env, request, headers);
	headers.set('Location', '/');

	return new Response(null, {
		status: 302,
		headers,
	});
}
