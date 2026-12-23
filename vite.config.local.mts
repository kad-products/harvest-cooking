import { readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, mergeConfig, type Plugin } from 'vite';
import baseConfig from './vite.config.mts';

// mergeConfig doesn't support callback-form configs as the base, so we resolve
// the base config function ourselves first, then merge at the object level.
//
// Overrides for running with locally linked @kad-products/sofrito and/or
// @kad-products/shed (via pnpm-workspace.yaml overrides: link:../sofrito etc.).
//
// Linked packages live outside the project root, which causes two problems
// specific to Vite 8 / Rolldown:
//
// 1. EXTERNAL_MODULES_CANNOT_BE_TRANSFORMED_TO_MODULES — Rolldown's native dep
//    scan treats files outside the project root inconsistently (external in one
//    pass, module in another). Excluding the linked packages prevents the scan
//    from entering their dist trees.
//
// 2. The Cloudflare vite plugin crashes when an SSR pre-bundle is invalidated
//    during startup (throws "new version of pre-bundle" instead of reloading).
//    Excluding their transitive ESM deps (radix-ui) stops those pre-bundles
//    from being created in the SSR environment.
//
// classnames is a CJS dep of @radix-ui/themes (in sofrito's private
// node_modules). Excluding sofrito cuts off its discovery, so it must be
// explicitly included so Vite pre-bundles it and rewrites CJS→ESM imports.
//
// radix-ui@1.9.1 added a top-level "source" field (./src/index.ts). When
// radix-ui is NOT pre-bundled (excluded above), Vite picks up "source" and
// loads TypeScript source instead of the compiled dist. We use resolve.aliases
// to point radix-ui and radix-ui/* directly at sofrito's compiled dist files,
// bypassing the "source" field entirely. This applies at both pre-bundling time
// (esbuild resolves the alias) and at runtime (Vite's module runner resolves it),
// so the rwsdk barrel can resolve radix-ui/internal without a lazy re-bundle.
//
// In Vite 8's Environment API, root-level optimizeDeps only applies to the
// client environment — the worker and ssr environments need the same config.
//
// Usage: pnpm dev:local

// @kad-products/sofrito is pnpm-linked — find radix-ui from sofrito's perspective
// so we get the same version sofrito compiled against. We follow the symlink at
// node_modules/@kad-products/sofrito using realpathSync because sofrito doesn't
// export ./package.json and createRequire needs a real directory to resolve from.
const sofritoSymlink = resolve(dirname(fileURLToPath(import.meta.url)), 'node_modules/@kad-products/sofrito');
const sofritoDir = realpathSync(sofritoSymlink);
const sofritoReq = createRequire(`${sofritoDir}/_vite-local-resolve.js`);
const radixUiDir = dirname(sofritoReq.resolve('radix-ui/package.json'));

// When @kad-products/sofrito is pnpm-linked, Vite skips dep pre-bundling and
// processes each file individually. It strips `.js` from `*.module.css.js`
// imports and tries to load `avatar.module.css` which doesn't exist in
// sofrito's dist (CSS is bundled into sofrito.css). This plugin intercepts
// those phantom resolutions and redirects them to the `.js` shim.
function sofritoCssModuleResolver(): Plugin {
	const isFromSofrito = (importer: string | undefined): boolean =>
		!!importer && (importer.includes('/sofrito/') || importer.includes('@kad-products/sofrito'));

	return {
		name: 'sofrito-css-module-resolver',
		enforce: 'pre',
		resolveId(id: string, importer: string | undefined): string | undefined {
			// Case A: Vite hasn't stripped yet — id = './avatar.module.css.js'
			// Resolve to an absolute filesystem path so no subsequent plugin sees a
			// .css-looking file and decides to strip the .js extension.
			if (id.endsWith('.module.css.js') && isFromSofrito(importer)) {
				if (id.startsWith('.') && importer) return resolve(dirname(importer), id);
				// Virtual module IDs (virtual:rwsdk:ssr:...) — let rwsdk handle the
				// prefix; we'll catch the stripped version in Case B below.
				return undefined;
			}

			// Case B: Something stripped the .js — id ends in '.module.css'.
			// The id may arrive as a relative path, an absolute path, or a /@fs/ URL.
			// resolveId must return an absolute filesystem path (not a /@fs/ URL) so
			// Vite can read the file from disk.
			if (id.endsWith('.module.css') && (isFromSofrito(importer) || id.includes('/sofrito/'))) {
				if (id.startsWith('/@fs/')) return `${id.slice(4)}.js`; // strip /@fs/ prefix
				if (id.startsWith('.') && importer) return `${resolve(dirname(importer), id)}.js`;
				return `${id}.js`;
			}
		},

		// Safety net: if resolution somehow slipped through and we're asked to load
		// a bare .module.css path from sofrito, read the .js file directly.
		load(id: string): string | null | undefined {
			if (id.endsWith('.module.css') && !id.endsWith('.module.css.js') && id.includes('/sofrito/')) {
				try {
					return readFileSync(`${id}.js`, 'utf-8');
				} catch {
					return null;
				}
			}
		},
	};
}

const localOptimizeDeps = {
	exclude: ['@kad-products/sofrito', '@kad-products/shed', '@radix-ui/themes', 'radix-ui'],
	include: ['classnames'],
};

export default defineConfig(env => {
	const base = typeof baseConfig === 'function' ? baseConfig(env) : baseConfig;
	return mergeConfig(base, {
		plugins: [sofritoCssModuleResolver()],
		resolve: {
			alias: [
				// radix-ui subpaths (e.g. radix-ui/internal) → dist/*.mjs
				{ find: /^radix-ui\/(.+)$/, replacement: `${radixUiDir}/dist/$1.mjs` },
				// bare radix-ui → dist/index.mjs
				{ find: 'radix-ui', replacement: `${radixUiDir}/dist/index.mjs` },
			],
		},
		optimizeDeps: localOptimizeDeps,
		environments: {
			worker: { optimizeDeps: localOptimizeDeps },
			ssr: { optimizeDeps: localOptimizeDeps },
		},
		server: {
			fs: {
				// Allow the dev server to serve files from outside the project root
				// (sofrito and shed live at ../sofrito and ../shed).
				allow: ['..'],
			},
		},
	});
});
