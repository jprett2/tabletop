import adapter from '@sveltejs/adapter-static'
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte'
import pkg from './package.json' with { type: 'json' }

const appId = pkg.name.replace(/[^a-zA-Z0-9_-]/g, '-')

/** @type {import('@sveltejs/kit').Config} */
const config = {
    preprocess: vitePreprocess({ script: true }),
    compilerOptions: {
        cssHash: ({ css, hash }) => `svelte-${appId}-${hash(css)}`
    },
    kit: {
        adapter: adapter({
            fallback: 'index.html'
        })
    }
}

export default config
