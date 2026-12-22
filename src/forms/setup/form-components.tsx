import { Button } from '@kad-products/sofrito';
import { useFormContext } from './context';

export function SubmitButton({ label }: { label: string }): React.ReactNode {
	const form = useFormContext();
	return (
		<form.Subscribe selector={(state: { isSubmitting: boolean }): boolean => state.isSubmitting}>
			{(isSubmitting: boolean): React.ReactNode => <Button loading={isSubmitting}>{label}</Button>}
		</form.Subscribe>
	);
}
