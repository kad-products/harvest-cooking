import { env } from 'cloudflare:workers';
import { clearSession } from '@kad-products/shed/browser-sessions';
import { route } from 'rwsdk/router';
import type { RequestInfo } from 'rwsdk/worker';
import { requirePermissions } from '@/interrupters';
import Pages__auth__login from './login';

async function logoutRedirect({ request }: RequestInfo): Promise<Response> {
	const headers = new Headers();
	await clearSession(env, request, headers);
	headers.set('Location', '/');

	return new Response(null, {
		status: 302,
		headers,
	});
}

export default {
	app: [route('/login', [requirePermissions('auth:login'), Pages__auth__login]), route('/logout', [logoutRedirect])],
};
