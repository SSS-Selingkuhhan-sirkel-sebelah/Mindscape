import adapter from '@sveltejs/adapter-auto';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

const apiProxyTarget = process.env.API_PROXY_TARGET || 'https://api-mindscape.kicauorgspark.my.id';

export default defineConfig({
	server: {
		proxy: {
			'/api': {
				target: apiProxyTarget,
				changeOrigin: true,
				cookieDomainRewrite: ''
			},
			'/healthz': {
				target: apiProxyTarget,
				changeOrigin: true
			}
		}
	},
	preview: {
		proxy: {
			'/api': {
				target: apiProxyTarget,
				changeOrigin: true,
				cookieDomainRewrite: ''
			},
			'/healthz': {
				target: apiProxyTarget,
				changeOrigin: true
			}
		}
	},
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			// adapter-auto only supports some environments, see https://svelte.dev/docs/kit/adapters for more information about adapters.
			adapter: adapter()
		})
	]
});
