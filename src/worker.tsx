import { botMiddleware, createLoggerMiddleware, headersMiddleware, sessionMiddleware } from '@kad-products/shed/middleware';
import { handlePageError } from '@kad-products/shed/worker-error';
import { except, prefix, render, route } from 'rwsdk/router';
import { type DefaultAppContext, defineApp, type RequestInfo } from 'rwsdk/worker';
import apiRoutes from '@/api/routes';
import AdminDocument from '@/documents/admin';
import AppDocument from '@/documents/app';
import NoJSDocument from '@/documents/no-js';
import apiKeyMiddleware from '@/middleware/api-key';
import corsMiddleware from '@/middleware/cors';
import permissionsMiddleware from '@/middleware/permissions';
import userMiddleware from '@/middleware/user';
import adminRoutes from '@/pages/admin/routes';
import authRoutes from '@/pages/auth/routes';
import NotFound from '@/pages/not-found';
import profileRoutes from '@/pages/profile/routes';
import recipeRoutes from '@/pages/recipes/routes';
import Pages__root from '@/pages/root';
import seasonRoutes from '@/pages/seasons/routes';
import usersRoutes from '@/pages/users/routes';
import testBridgeRoutes from '@/test-bridge';

export { BrowserSessionDurableObject } from '@kad-products/shed/browser-sessions';
export * from '@/workflows';

export default defineApp(
	[
		botMiddleware,
		createLoggerMiddleware(import.meta.env.DEV),
		headersMiddleware,
		corsMiddleware,
		sessionMiddleware,
		apiKeyMiddleware,
		userMiddleware,
		permissionsMiddleware,
		...testBridgeRoutes,
		prefix('/api', apiRoutes),
		render(AdminDocument, [prefix('/admin', adminRoutes.admin)]),
		render(NoJSDocument, [prefix('/recipes', recipeRoutes.noJS)]),
		render(AppDocument, [
			except<RequestInfo<DefaultAppContext>>(handlePageError),
			route('/', Pages__root),
			prefix('/auth', authRoutes.app),
			prefix('/profile', profileRoutes.app),
			prefix('/recipes', recipeRoutes.app),
			prefix('/seasons', seasonRoutes.app),
			prefix('/users', usersRoutes.app),
			route('*', NotFound),
		]),
	],
	{
		// Allow the tunnel origin in dev so rwsdk's same-origin check passes when
		// req.url is localhost but the browser Origin header is the tunnel hostname.
		allowedOrigins: import.meta.env.VITE_BASE_URL ? [import.meta.env.VITE_BASE_URL] : undefined,
	},
);
