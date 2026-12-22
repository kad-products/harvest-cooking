import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
	testDir: './src',
	testMatch: '**/*.ct.test.tsx',
	timeout: 10 * 1000,
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 2 : 0,
	workers: process.env.CI ? 1 : undefined,
	reporter: 'html',
	projects: [
		{
			name: 'components',
			use: {
				...devices['Desktop Chrome'],
				baseURL: 'http://localhost:5173/playwright/gallery/index.html',
				serviceWorkers: 'block',
				reuseContext: true,
			},
		},
	],
	webServer: {
		command: 'pnpm dev',
		url: 'http://localhost:5173/playwright/gallery/index.html',
		reuseExistingServer: !process.env.CI,
		timeout: 60_000,
	},
});
