import adapter from '@sveltejs/adapter-static'
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte'

const appId = 'tabletop-southern-pacific-ui'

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
