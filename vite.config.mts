import { cloudflare } from '@cloudflare/vite-plugin';
import { visualizer } from 'rollup-plugin-visualizer';
import { redwood } from 'rwsdk/vite';
import { defineConfig, loadEnv, type Plugin } from 'vite';

// rwsdk's findExports detects named export declarations by checking
// `matchText.includes("export {")` (note the space). Minified node_modules
// files emit `export{...}` without a space, so findExports returns nothing,
// the RSC client-reference transform produces a stub with no exports, and
// Rolldown fails with '"X" is not exported'. This plugin normalises the syntax
// before rwsdk sees those files.
// issue filed with rwsdk: https://github.com/redwoodjs/sdk/issues/1319
function normalizeMinifiedUseClientExports(): Plugin {
	return {
		name: 'normalize-minified-use-client-exports',
		enforce: 'pre',
		transform: {
			filter: {
				code: /['"]use client['"]/,
			},
			handler(code: string): { code: string } | null {
				if (!code.includes('export{')) return null;
				return { code: code.replace(/\bexport\{/g, 'export {') };
			},
		},
	};
}

// Surfaces the real error ("missing 'use client'") in the HMR overlay before
// it gets swallowed and replaced by the cryptic RSC stream error:
// "chunk.reason.enqueueModel is not a function"
function detectMissingUseClient(): Plugin {
	const hookImportPattern =
		/import\s+\{[^}]*\b(useState|useEffect|useRef|useCallback|useMemo|useReducer|useContext|useLayoutEffect|useImperativeHandle)\b/;

	return {
		name: 'detect-missing-use-client',
		enforce: 'pre',
		transform: {
			filter: {
				id: { include: /\/src\/.*\.[jt]sx?$/, exclude: /node_modules/ },
			},
			handler(code: string, id: string): void {
				if (/"use (client|server)"|'use (client|server)'/.test(code.slice(0, 256))) {
					return;
				}
				if (hookImportPattern.test(code)) {
					this.error(
						`Missing 'use client' directive: ${id.replace(`${process.cwd()}/`, '')} imports React hooks but has no 'use client' at the top of the file.`,
					);
				}
			},
		},
	};
}

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), '');
	const tunnelHost = env.VITE_BASE_URL ? new URL(env.VITE_BASE_URL).host : null;

	return {
		css: {
			modules: {
				localsConvention: 'camelCase',
			},
		},
		optimizeDeps: {
			// sofrito is a local linked package whose minified dist files confuse Rolldown's
			// dep scan and optimization (EXTERNAL_MODULES_CANNOT_BE_TRANSFORMED_TO_MODULES,
			// MISSING_EXPORT). Excluding it lets Vite serve sofrito through the normal
			// transform pipeline where normalizeMinifiedUseClientExports can fix export{} syntax.
			// @radix-ui/themes lives in sofrito's private node_modules and has the same
			// minified export{} problem — excluding it prevents Rolldown from attempting to
			// bundle it during dep optimization where our fix plugin doesn't run.
			exclude: ['@kad-products/sofrito', '@radix-ui/themes'],
			// classnames and radix-ui are deps of @radix-ui/themes (in sofrito's private
			// node_modules). Excluding sofrito and radix cuts off discovery of these packages,
			// so they must be explicitly included. Without this, classnames (a CJS package)
			// gets served raw by Vite and fails in the browser — it has no ESM default export
			// until Vite pre-bundles it. radix-ui is already in the hoisted pnpm store.
			include: ['classnames', 'radix-ui'],
		},
		// In Vite 8's Environment API, root-level optimizeDeps only applies to the client
		// environment. The worker and ssr environments run their own optimizers and need
		// the same excludes applied explicitly to prevent Rolldown from trying to bundle
		// sofrito's minified files from outside the project root.
		environments: {
			worker: {
				optimizeDeps: {
					exclude: ['@kad-products/sofrito', '@radix-ui/themes'],
					include: ['classnames', 'radix-ui'],
				},
			},
			ssr: {
				optimizeDeps: {
					exclude: ['@kad-products/sofrito', '@radix-ui/themes'],
					include: ['classnames', 'radix-ui'],
				},
			},
		},
		server: {
			fs: {
				// Allow serving files from the linked sofrito package outside the project root.
				allow: ['..'],
			},
			...(tunnelHost && {
				cors: false,
				allowedHosts: [tunnelHost],
				hmr: {
					host: tunnelHost,
					protocol: 'wss',
				},
			}),
		},
		plugins: [
			normalizeMinifiedUseClientExports(),
			detectMissingUseClient(),
			cloudflare({
				viteEnvironment: { name: 'worker' },
			}),
			redwood(),
			{
				...visualizer({ open: false, filename: 'bundle-stats-client.html' }),
				applyToEnvironment: (env: { name: string }) => env.name === 'client',
			},
			{
				...visualizer({ open: false, filename: 'bundle-stats-worker.html' }),
				applyToEnvironment: (env: { name: string }) => env.name === 'worker',
			},
		],
	};
});
