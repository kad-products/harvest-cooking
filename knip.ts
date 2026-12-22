export default {
	tags: ['-lintignore', '-knipTestExport'],
	ignoreExportsUsedInFile: true,
	entry: ['tests/mocks/**', 'tests/worker.ts', 'playwright/gallery/main.tsx'],
	ignoreFiles: ['src/client.tsx', 'release.config.js'],
	vite: {
		// vite.config.local.mts also matches vite.config.* — restricting to the
		// canonical config prevents knip from executing it in CI where dev:init
		// (called by the redwood() plugin constructor) is not runnable.
		config: ['vite.config.mts'],
	},
	compilers: {
		css: (text: string): string => [...text.matchAll(/(?<=@)import[^;]+/g)].join('\n'),
	},
};
