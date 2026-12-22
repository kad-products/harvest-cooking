import { expect, test } from '@playwright/test';

test('renders title and actions', async ({ mount }) => {
	const component = await mount('components/design-system/card/RzCard/WithTitleAndActions');
	await expect(component).toHaveScreenshot();
});

test('renders title, body, and actions', async ({ mount }) => {
	const component = await mount('components/design-system/card/RzCard/WithTitleBodyAndActions');
	await expect(component).toHaveScreenshot();
});

test('renders with no body when omitted', async ({ mount }) => {
	const component = await mount('components/design-system/card/RzCard/WithNoBody');
	await expect(component).toHaveScreenshot();
});

test('renders multiple actions', async ({ mount }) => {
	const component = await mount('components/design-system/card/RzCard/WithMultipleActions');
	await expect(component).toHaveScreenshot();
});
