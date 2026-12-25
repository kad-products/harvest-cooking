import { Heading, Text } from '@kad-products/sofrito';
import type { RequestInfo } from 'rwsdk/worker';
import PasskeyRegistration from '@/components/PasskeyRegistration';
import AppLayout from '@/layouts/app';

export default function Pages__users__register({ ctx, request }: RequestInfo): React.JSX.Element {
	const searchParams = new URL(request.url).searchParams;
	const username = searchParams.get('username');
	return (
		<AppLayout currentBasePage="users" pageTitle="Register" ctx={ctx}>
			<div>
				<a href="/auth/identify">Back to Login</a>
			</div>
			<Heading size="6">
				Register <strong>{username}</strong> as a user
			</Heading>
			<Text>
				The username <strong>{username}</strong> is not taken, pick your initial authentication method below (you an add and
				change them later) to get started.
			</Text>
			{username && <PasskeyRegistration username={username} />}
		</AppLayout>
	);
}
