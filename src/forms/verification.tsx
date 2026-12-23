'use client';
import type { ActionState } from '@kad-products/shed/response';
import { toFormErrors } from '@kad-products/shed/response';
import { Form } from '@kad-products/sofrito';
import { useState } from 'react';
import { saveVerification } from '@/actions/verifications';
import { verificationsSchemas } from '@/schemas';
import type { VerificationDBRead, VerificationFormInput } from '@/types';
import { useAppForm } from './setup/context';
import { FormDevtools } from './setup/FormDevtools';

export default function VerificationForm({ verification }: { verification: VerificationFormInput }): React.ReactNode {
	const [formState, setFormState] = useState<ActionState<VerificationDBRead>>();

	const form = useAppForm({
		formId: 'verification',
		defaultValues: verification,
		validators: {
			onBlur: verificationsSchemas.form,
		},
		onSubmit: async ({ value }: { value: VerificationFormInput }): Promise<void> => {
			setFormState(await saveVerification(value));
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
				{formErrors?.form && <p className="error">{formErrors.form}</p>}
				{formState && 'data' in formState && <p className="success">Verification saved.</p>}
				<form.AppForm>
					<form.SubmitButton label="Save Verification" />
				</form.AppForm>
			</Form.Root>
			<FormDevtools />
		</>
	);
}
