import { mkdirSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { createGameFork, scenarioJson } from '@tabletop/common'
import { SpRuntime } from '@tabletop/southern-pacific'
import { SCENARIOS } from './scenarioPositions.js'
import { tableWhere } from './scriptedSeats.js'
import type { PlayedTable } from './sessionHarness.js'

// Writes the harness's scenarios from games of scripted seats, every move played through the
// engine, one for each position in `scenarioPositions.ts`. The unit tests leave it out; write
// them again, after a change to the state or an action, with
// `pnpm exec vitest run --config vitest.scenarios.config.ts`. `model/scenarioFiles.spec.ts`
// replays each through the engine, and `tests/scenarios.spec.ts` opens each in the harness.
// Through a variable, so Vite does not take the URL for an asset import.
const here = import.meta.url
const folder = new URL('../../scenarios/', here)

function save(slug: string, table: PlayedTable) {
    const title = slug.charAt(0).toUpperCase() + slug.slice(1).replaceAll('-', ' ')
    const scenario = createGameFork({
        game: table.game,
        state: table.state,
        actions: table.actions,
        actionIndex: table.actions.length - 1,
        runtime: SpRuntime,
        name: title
    })
    writeFileSync(new URL(`${slug}.json`, folder), scenarioJson(scenario))
}

describe('the harness scenarios', () => {
    it('writes a scenario for each position the table must show', { timeout: 900_000 }, () => {
        mkdirSync(folder, { recursive: true })
        for (const { slug, position, lean } of SCENARIOS) {
            save(slug, tableWhere(position, lean))
        }
        expect(SCENARIOS.length).toBeGreaterThan(0)
    })
})
