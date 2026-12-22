import { AccessError } from '@kad-products/shed/errors';
import type { JSX } from 'react';
import type { DefaultAppContext, RequestInfo } from 'rwsdk/worker';
import RootErrorHandler from './components/RootErrorHandler';

/**
 * Top-level error handler for the render tree. Exported for unit testing.
 *
 * Branches on request type, not error class:
 * - Server action requests (identified by the __rsc_action_id query param that
 *   rwsdk stamps on every action call) always get a JSON ActionState response
 *   so the form layer can surface the error.
 * - Page navigation requests always get the React RootErrorHandler component.
 */
export function handlePageError(error: unknown, { request, ctx }: RequestInfo<DefaultAppContext>): Response | JSX.Element {
	const isActionRequest = new URL(request.url).searchParams.has('__rsc_action_id');

	if (isActionRequest) {
		const message = error instanceof Error ? error.message : 'An unexpected error occurred';
		const code = error instanceof AccessError ? error.code : 500;
		return Response.json({ success: false, code, errors: { _form: [message] } }, { status: code });
	}

	ctx.logger.error('Unhandled error', { error });
	return <RootErrorHandler error={error as Error} />;
}
