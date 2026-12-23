'use client';
import type { ActionState } from '@kad-products/shed/response';
import { toFormErrors } from '@kad-products/shed/response';
import { Form } from '@kad-products/sofrito';
import { useState } from 'react';
import { saveUser } from '@/actions/users';
import { userRoles } from '@/data/roles';
import { usersSchemas } from '@/schemas';
import type { UserAdminEditInput, UserDBRead } from '@/types';
import { useAppForm } from './setup/context';

const roleOptions = userRoles.map(r => ({ value: r, label: r[0] + r.slice(1).toLowerCase() }));

export default function UserForm({ user }: { user: UserAdminEditInput }): React.ReactNode {
	const [formState, setFormState] = useState<ActionState<UserDBRead>>();

	const form = useAppForm({
		formId: 'user',
		defaultValues: user,
		validators: {
			onBlur: usersSchemas.adminEdit,
		},
		onSubmit: async ({ value }: { value: UserAdminEditInput }): Promise<void> => {
			setFormState(await saveUser(value));
		},
	});

	const formErrors = formState ? toFormErrors(formState) : undefined;

	return (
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
			<form.AppField name="role">
				{(field): React.ReactNode => <field.SelectInput label="Role" options={roleOptions} required />}
			</form.AppField>
			{/* biome-ignore-end lint/nursery/useExplicitType: TanStack Form field render prop — parameter type is a deep internal generic impractical to annotate */}
			{formErrors?.form && <p className="error">{formErrors.form}</p>}
			{formState && 'data' in formState && <p className="success">User saved.</p>}
			<form.AppForm>
				<form.SubmitButton label="Save User" />
			</form.AppForm>
		</Form.Root>
	);
}
