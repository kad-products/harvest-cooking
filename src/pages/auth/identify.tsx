import { Heading, Text } from '@kad-products/sofrito';
import type { RequestInfo } from 'rwsdk/worker';
import UserIdentificationForm from '@/forms/user-identification';
import AppLayout from '@/layouts/app';

export default function Pages__auth__identify({ ctx }: RequestInfo): React.JSX.Element {
	return (
		<AppLayout currentBasePage="auth" pageTitle="Identify" ctx={ctx}>
			<Heading size="3">Let's find you</Heading>
			<Text>Give us your username (or ATP handle) to get started</Text>
			<UserIdentificationForm />
		</AppLayout>
	);
}
