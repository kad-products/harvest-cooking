import { expect, test } from '@playwright/test';

test('renders basic left nav with single item', async ({ mount }) => {
	const component = await mount('components/design-system/left-nav/RzLeftNav/WithSingleItem');
	await expect(component).toHaveScreenshot();
});

test('renders profile left nav for user with no permissions', async ({ mount }) => {
	const component = await mount('components/design-system/left-nav/RzLeftNav/RecipesNavNoPermissions');
	await expect(component).toHaveScreenshot();
});
