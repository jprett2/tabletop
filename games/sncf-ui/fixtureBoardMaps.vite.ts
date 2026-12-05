import type { Plugin } from 'vite'

const BOARD_MAPS = /\/sncf\/esm\/data\/boardMaps\.js$/

// The boards are not transcribed yet, so the dev harness, its browser specs and the unit specs
// play on the engine's fixture maps, as the engine's own specs do: every import of the engine's
// board registry resolves to its fixture registry instead. It applies only while serving (the
// harness and the specs); the built and bundled UI never takes it, and draws whatever map the
// state names.
export function fixtureBoardMaps(): Plugin {
    return {
        name: 'sncf-fixture-board-maps',
        apply: 'serve',
        enforce: 'pre',
        async resolveId(source, importer, options) {
            if (importer === undefined || !source.endsWith('boardMaps.js')) {
                return null
            }
            const resolved = await this.resolve(source, importer, { ...options, skipSelf: true })
            if (resolved === null || !BOARD_MAPS.test(resolved.id)) {
                return null
            }
            return resolved.id.replace(BOARD_MAPS, '/sncf/esm/testing/fixtureBoardMaps.js')
        }
    }
}
