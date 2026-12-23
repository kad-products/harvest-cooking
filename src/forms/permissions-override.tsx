'use client';
import type { ActionState } from '@kad-products/shed/response';
import { toFormErrors } from '@kad-products/shed/response';
import { Form } from '@kad-products/sofrito';
import { useState } from 'react';
import { clearPermissionsOverride, savePermissionsOverride } from '@/actions/permissions';
import permissions from '@/data/permissions';
import { permissionsOverrideSchemas } from '@/schemas';
import type { Permission } from '@/types';
import { useAppForm } from './setup/context';
import { FormDevtools } from './setup/FormDevtools';

export default function PermissionsOverrideForm({ currentPermissions }: { currentPermissions: Permission[] }): React.ReactNode {
	const [formState, setFormState] = useState<ActionState<Permission[]>>();

	const form = useAppForm({
		formId: 'permissions-override',
		defaultValues: { permissions: currentPermissions },
		validators: {
			onBlur: permissionsOverrideSchemas.form,
		},
		onSubmit: async ({
			value: formDataObj,
			meta,
		}: {
			value: { permissions: Permission[] };
			meta: { submitAction?: string };
		}): Promise<void> => {
			console.log('Submitting permissions override form', { formDataObj, meta });
			if (meta?.submitAction === 'reset') {
				setFormState(await clearPermissionsOverride());
			} else {
				setFormState(await savePermissionsOverride(formDataObj));
			}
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
				<form.AppField name="permissions">
					{(field): React.ReactNode => <field.CheckboxGroupInput label="Permissions" required options={permissionsOptions} />}
				</form.AppField>
				{/* biome-ignore-end lint/nursery/useExplicitType: TanStack Form field render prop — parameter type is a deep internal generic impractical to annotate */}
				{formErrors?.form && <p className="error">{formErrors.form}</p>}
				{formState && 'data' in formState && <p className="success">Permissions override saved!</p>}
				<form.AppForm>
					<form.SubmitButton label="Save Permissions Override" />
					<button type="submit" onClick={(): Promise<void> => form.handleSubmit({ submitAction: 'reset' })}>
						Clear Permissions Override
					</button>
				</form.AppForm>
			</Form.Root>
			<FormDevtools />
		</>
	);
}
