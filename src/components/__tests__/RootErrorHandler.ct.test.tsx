import { expect, test } from '@playwright/test';

test('renders error message', async ({ mount }) => {
	const component = await mount('components/RootErrorHandler/WithBasicError');
	await expect(component).toHaveScreenshot();
});

test('renders error with additional properties', async ({ mount }) => {
	const component = await mount('components/RootErrorHandler/WithAdditionalProperties');
	await expect(component).toHaveScreenshot();
});
