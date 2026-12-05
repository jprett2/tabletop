import { flushSync } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import { assertExists } from '@tabletop/common'
import { ActionType, railroadsIn } from '@tabletop/sncf'
import { FIXTURE_MARSEILLE_HEX } from '@tabletop/sncf/testing'
import {
    act,
    disposeSessions,
    hydrated,
    openSeatView,
    openSessionOn,
    startTable
} from '$lib/testing/sessionHarness.js'
import type { SncfGameSession } from './session.svelte.js'

afterEach(() => disposeSessions())

async function settled(session: SncfGameSession) {
    flushSync()
    await session.waitForVisibleTransitionSettled()
    flushSync()
}

// The suburb next to Marseille on the fixture France.
const SUBURB_BY_MARSEILLE = 'hex.fr.2-6'

describe('the building band', () => {
    it('names the city the last track entered, what it gained and the railroad’s points; nothing for a hex that gains none', async () => {
        const start = startTable(4)
        const [railroadId] = railroadsIn(hydrated(start).track, SUBURB_BY_MARSEILLE)
        assertExists(railroadId, 'A railroad starts beside Marseille')
        const dana = await openSessionOn(act(start, { type: ActionType.ChooseBuild, railroadId }))
        expect(dana.lastTrack).toBeUndefined()
        expect(dana.legalHexes).toContain(FIXTURE_MARSEILLE_HEX)
        await dana.buildTrack(FIXTURE_MARSEILLE_HEX)
        await settled(dana)
        expect(dana.lastTrack).toEqual({
            hexId: FIXTURE_MARSEILLE_HEX,
            pointsGained: 4,
            railroadPoints: 4
        })
        const rural = dana.legalHexes.find((hexId) => dana.board.kind(hexId) === 'rural')
        assertExists(rural, 'A rural hex to enter')
        await dana.buildTrack(rural)
        await settled(dana)
        expect(dana.lastTrack).toEqual({ hexId: rural, pointsGained: 0, railroadPoints: 4 })
    })

    it('shows the last track only in the builder’s own build', async () => {
        const start = startTable(4)
        const [railroadId] = railroadsIn(hydrated(start).track, SUBURB_BY_MARSEILLE)
        assertExists(railroadId, 'A railroad starts beside Marseille')
        const built = act(act(start, { type: ActionType.ChooseBuild, railroadId }), {
            type: ActionType.BuildTrack,
            hexId: FIXTURE_MARSEILLE_HEX
        })
        expect((await openSeatView(built, 'dana')).lastTrack?.hexId).toBe(FIXTURE_MARSEILLE_HEX)
        expect((await openSeatView(built, 'rhys')).lastTrack).toBeUndefined()
    })
})
