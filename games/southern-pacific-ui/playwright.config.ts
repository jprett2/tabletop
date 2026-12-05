import type { PlaywrightTestConfig } from '@playwright/test'

const config: PlaywrightTestConfig = {
    webServer: {
        command: 'pnpm run dev --port 4273',
        port: 4273,
        reuseExistingServer: !process.env.CI
    },
    // Specs of layout and play run with reduced motion, so each step shows at once; the motion's
    // own spec (tests/motion.spec.ts) turns full motion back on.
    use: {
        baseURL: 'http://localhost:4273',
        viewport: { width: 1280, height: 900 },
        reducedMotion: 'reduce'
    },
    timeout: 60_000,
    testDir: 'tests',
    testMatch: /(.+\.)?(test|spec)\.[jt]s/
}

export default config
