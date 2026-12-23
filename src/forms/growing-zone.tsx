'use client';
import type { ActionState } from '@kad-products/shed/response';
import { toFormErrors } from '@kad-products/shed/response';
import { Form } from '@kad-products/sofrito';
import { useState } from 'react';
import { saveGrowingZone } from '@/actions/growing-zone';
import { growingZonesSchemas } from '@/schemas';
import type { GrowingZoneDBRead, GrowingZoneFormInput } from '@/types';
import { useAppForm } from './setup/context';
import { FormDevtools } from './setup/FormDevtools';

export default function GrowingZoneForm({ growingZone }: { growingZone: GrowingZoneFormInput }): React.ReactNode {
	const [formState, setFormState] = useState<ActionState<GrowingZoneDBRead>>();

	const form = useAppForm({
		formId: 'growing-zone',
		defaultValues: growingZone,
		validators: {
			onBlur: growingZonesSchemas.form,
		},
		onSubmit: async ({ value }: { value: GrowingZoneFormInput }): Promise<void> => {
			setFormState(await saveGrowingZone(value));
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
				<form.AppField name="name">{(field): React.ReactNode => <field.TextInput label="Name" required />}</form.AppField>
				<form.AppField name="code">{(field): React.ReactNode => <field.TextInput label="Code" required />}</form.AppField>
				{/* biome-ignore-end lint/nursery/useExplicitType: TanStack Form field render prop — parameter type is a deep internal generic impractical to annotate */}
				{formErrors?.form && <p className="error">{formErrors.form}</p>}
				{formState && 'data' in formState && <p className="success">Growing Zone saved.</p>}
				<form.AppForm>
					<form.SubmitButton label="Save Growing Zone" />
				</form.AppForm>
			</Form.Root>
			<FormDevtools />
		</>
	);
}
