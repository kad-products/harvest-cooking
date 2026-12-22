import { defineConfig, mergeConfig } from 'vite';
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
// In Vite 8's Environment API, root-level optimizeDeps only applies to the
// client environment — the worker and ssr environments need the same config.
//
// Usage: pnpm dev:local

const localOptimizeDeps = {
	exclude: ['@kad-products/sofrito', '@kad-products/shed', '@radix-ui/themes', 'radix-ui'],
	include: ['classnames'],
};

export default defineConfig(env => {
	const base = typeof baseConfig === 'function' ? baseConfig(env) : baseConfig;
	return mergeConfig(base, {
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
