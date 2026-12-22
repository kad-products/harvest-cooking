import { resolve } from 'node:path';
import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
	stories: ['../src/components/**/*.stories.tsx'],
	framework: {
		name: '@storybook/react-vite',
		options: {},
	},
	viteFinal: async viteConfig => {
		viteConfig.resolve ??= {};
		viteConfig.resolve.alias = {
			...((viteConfig.resolve.alias as Record<string, string>) ?? {}),
			'@': resolve(import.meta.dirname, '../src'),
		};
		return viteConfig;
	},
};

export default config;
