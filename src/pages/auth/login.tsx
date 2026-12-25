import { Heading } from '@kad-products/sofrito';
import type { RequestInfo } from 'rwsdk/worker';
import PasskeyLogin from '@/components/PasskeyLogin';
import AppLayout from '@/layouts/app';

export default function Pages__auth__login({ ctx, request }: RequestInfo): React.JSX.Element {
	const searchParams = new URL(request.url).searchParams;
	const username = searchParams.get('username');
	return (
		<AppLayout currentBasePage="auth" pageTitle="Login" ctx={ctx}>
			<Heading size="3">
				Login as <strong>{username}</strong>
			</Heading>
			<h2>Passkeys</h2>
			<p>
				We only support passkey login right now as it is a smooth user experience and much more secure than standard username and
				password. If you're not familiar with passkeys, take a look at our quick explanation here or dive into the technical
				details here.
			</p>
			<div className="login-options">
				<PasskeyLogin />
			</div>
		</AppLayout>
	);
}
