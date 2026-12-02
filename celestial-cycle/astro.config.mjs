// @ts-check
import { defineConfig, envField, sessionDrivers } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import react from '@astrojs/react';
import keystatic from '@keystatic/astro';

export default defineConfig({
	output: 'server',
	adapter: cloudflare({ imageService: 'compile', prerenderEnvironment: 'node' }),
	integrations: [react(), keystatic()],
	session: { driver: sessionDrivers.lruCache() },
	vite: {
		environments: {
			ssr: {
				optimizeDeps: {
					noDiscovery: true,
					entries: [],
					exclude: ['@keystatic/astro/api', 'virtual:keystatic-config'],
				},
			},
		},
		optimizeDeps: {
			entries: ['keystatic.config.*', '!.astro/keystatic-imports.js'],
			exclude: ['@keystatic/astro/api'],
		},
		build: {
			rollupOptions: {
				input: '@astrojs/cloudflare/entrypoints/server',
			},
		},
	},
	env: {
		schema: {
			KEYSTATIC_GITHUB_CLIENT_ID: envField.string({ context: 'server', access: 'secret', optional: true }),
			KEYSTATIC_GITHUB_CLIENT_SECRET: envField.string({ context: 'server', access: 'secret', optional: true }),
			KEYSTATIC_SECRET: envField.string({ context: 'server', access: 'secret', optional: true }),
		},
	},
});
