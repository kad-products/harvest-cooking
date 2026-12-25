'use client';
import type { ActionState } from '@kad-products/shed/response';
import { toFormErrors } from '@kad-products/shed/response';
import { Button, Callout, Form } from '@kad-products/sofrito';
import { useState } from 'react';
import { navigate } from 'rwsdk/client';
import { userIdentification } from '@/actions/users';
import { usersSchemas } from '@/schemas';
import type { UserDBRead, UserIdentificationFormInput } from '@/types';
import { useAppForm } from './setup/context';
import { FormDevtools } from './setup/FormDevtools';

export default function UserIdentificationForm(): React.ReactNode {
	const [formState, setFormState] = useState<ActionState<UserDBRead>>();

	const form = useAppForm({
		formId: 'username',
		defaultValues: {
			username: '',
		},
		validators: {
			onBlur: usersSchemas.userIdentification,
		},
		onSubmit: async ({ value, meta }: { value: UserIdentificationFormInput; meta: { submitAction?: string } }): Promise<void> => {
			if (meta?.submitAction === 'register') {
				try {
					const state = await userIdentification(value, meta?.submitAction);
					if (state.outcomes?.find(o => o.code === 'NO_RECORD_FOUND_ERROR')) {
						navigate(`/users/register?username=${value.username}`);
					} else {
						console.log(state);
						setFormState(state);
					}
				} catch (err) {
					console.log(err);
					alert(`An error occurred while trying to register the user, check the console for details`);
				}
			} else {
				try {
					const state = await userIdentification(value, meta?.submitAction);
					if ('data' in state) {
						navigate(`/auth/login?username=${value.username}`);
					} else {
						console.log(state);
						setFormState(state);
					}
				} catch (err) {
					console.log(err);
					alert(`An error while trying to find the user, check the console for details`);
				}
			}
		},
	});

	const formErrors = formState ? toFormErrors(formState) : undefined;

	return (
		<>
			<Form.Root
				className="hvst-form"
				onSubmit={(e: React.FormEvent): void => {
					e.preventDefault();
					e.stopPropagation();
					form.handleSubmit();
				}}
			>
				{/* biome-ignore-start lint/nursery/useExplicitType: TanStack Form field render prop — parameter type is a deep internal generic impractical to annotate */}
				<form.AppField name="username">{(field): React.ReactNode => <field.TextInput label="Username" required />}</form.AppField>
				{/* biome-ignore-end lint/nursery/useExplicitType: TanStack Form field render prop — parameter type is a deep internal generic impractical to annotate */}
				{formErrors?.form && <Callout mode="ERROR">{formErrors.form}</Callout>}
				{formState && 'data' in formState && <p className="success">Username found.</p>}
				<form.AppForm>
					<form.SubmitButton label="Find me" />
					<Button type="button" onClick={(): Promise<void> => form.handleSubmit({ submitAction: 'register' })}>
						Register Account
					</Button>
				</form.AppForm>
			</Form.Root>
			<FormDevtools />
		</>
	);
}
