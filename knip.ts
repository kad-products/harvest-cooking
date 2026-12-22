export default {
	tags: ['-lintignore', '-knipTestExport'],
	ignoreExportsUsedInFile: true,
	entry: ['tests/mocks/**', 'tests/worker.ts', 'playwright/gallery/main.tsx'],
	ignoreFiles: ['src/client.tsx', 'release.config.js'],
	compilers: {
		css: (text: string): string => [...text.matchAll(/(?<=@)import[^;]+/g)].join('\n'),
	},
};
