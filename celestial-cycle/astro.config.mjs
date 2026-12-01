// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import keystatic from '@keystatic/astro';

// https://astro.build/config
export default defineConfig(({ command }) => {
	return {
		output: 'server',
		integrations: [react(), keystatic()],
	};
});
