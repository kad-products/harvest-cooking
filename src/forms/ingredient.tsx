'use client';
import type { ActionState } from '@kad-products/shed/response';
import { toFormErrors } from '@kad-products/shed/response';
import { Form } from '@kad-products/sofrito';
import { useState } from 'react';
import { saveIngredient } from '@/actions/ingredients';
import { ingredientsSchemas } from '@/schemas';
import type { IngredientDBRead, IngredientFormInput } from '@/types';
import { useAppForm } from './setup/context';
import { FormDevtools } from './setup/FormDevtools';

export default function IngredientForm({ ingredient }: { ingredient: IngredientFormInput }): React.ReactNode {
	const [formState, setFormState] = useState<ActionState<IngredientDBRead>>();

	const form = useAppForm({
		formId: 'ingredient',
		defaultValues: ingredient,
		validators: {
			onBlur: ingredientsSchemas.form,
		},
		onSubmit: async ({ value }: { value: IngredientFormInput }): Promise<void> => {
			setFormState(await saveIngredient(value));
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
				<form.AppField name="description">
					{(field): React.ReactNode => <field.TextareaInput label="Description" />}
				</form.AppField>
				<form.AppField name="hasSeasons">{(field): React.ReactNode => <field.SwitchInput label="Has Seasons" />}</form.AppField>
				{/* biome-ignore-end lint/nursery/useExplicitType: TanStack Form field render prop — parameter type is a deep internal generic impractical to annotate */}
				{formErrors?.form && <p className="error">{formErrors.form}</p>}
				{formState && 'data' in formState && <p className="success">Ingredient saved.</p>}
				<form.AppForm>
					<form.SubmitButton label="Save Ingredient" />
				</form.AppForm>
			</Form.Root>
			<FormDevtools />
		</>
	);
}
