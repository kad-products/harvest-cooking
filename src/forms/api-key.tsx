'use client';
import type { ActionState } from '@kad-products/shed/response';
import { toFormErrors } from '@kad-products/shed/response';
import { Form } from '@kad-products/sofrito';
import { useState } from 'react';
import { saveApiKey } from '@/actions/api-keys';
import permissions from '@/data/permissions';
import { apiKeysSchemas } from '@/schemas';
import type { ApiKeyDBRead, ApiKeyFormInput } from '@/types';
import { useAppForm } from './setup/context';
import { FormDevtools } from './setup/FormDevtools';

export default function ApiKeyForm({
	apiKey,
	currentUserId,
}: {
	apiKey?: ApiKeyFormInput;
	currentUserId: string;
}): React.ReactNode {
	const [formState, setFormState] = useState<ActionState<ApiKeyDBRead>>();

	const newApiKeyDefaults: ApiKeyFormInput = {
		permissions: [],
		name: '',
		userId: currentUserId,
		revokeAt: '',
	};

	const form = useAppForm({
		formId: 'api-key',
		defaultValues: apiKey ? apiKey : newApiKeyDefaults,
		validators: {
			onBlur: apiKeysSchemas.form,
		},
		onSubmit: async ({ value: formDataObj }: { value: ApiKeyFormInput }): Promise<void> => {
			setFormState(await saveApiKey(formDataObj));
		},
	});

	const permissionsOptions: Array<{ value: string; label: string }> = [];
	for (const [resource, actions] of Object.entries(permissions)) {
		for (const [action] of Object.entries(actions)) {
			permissionsOptions.push({
				label: `${resource}:${action}`,
				value: `${resource}:${action}`,
			});
		}
	}

	const buttonText = apiKey ? 'Save API Key' : 'Create API Key';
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
				<form.AppField name="name">{(field): React.ReactNode => <field.TextInput label="Name" required />}</form.AppField>
				<form.AppField name="revokeAt">
					{(field): React.ReactNode => <field.DateInput label="Revoke At" required />}
				</form.AppField>
				<form.AppField name="permissions">
					{(field): React.ReactNode => <field.CheckboxGroupInput label="Permissions" required options={permissionsOptions} />}
				</form.AppField>
				{/* biome-ignore-end lint/nursery/useExplicitType: TanStack Form field render prop — parameter type is a deep internal generic impractical to annotate */}
				{formErrors?.form && <p className="error">{formErrors.form}</p>}
				{formState && 'data' in formState && <p className="success">API Key saved!</p>}
				<form.AppForm>
					<form.SubmitButton label={buttonText} />
				</form.AppForm>
			</Form.Root>
			<FormDevtools />
		</>
	);
}
