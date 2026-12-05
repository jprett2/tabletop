import { describe, expect, it } from 'vitest'
import { FIXTURE_BOARD } from '../testing/fixtureMap.js'
import { BOARD_MAPS } from '../data/boardMaps.js'
import { drawExtraStarter, extraStarterPool, initialRailroads, initialShares } from './setup.js'

const neverDrawn = () => {
    throw new Error('No draw expected')
}

describe('setup: the railroads available at the start (rules-interpretations: Maps and their starting railroads)', () => {
    it('makes the starting set available and every other railroad unavailable', () => {
        expect(initialRailroads(FIXTURE_BOARD)).toEqual({
            'south-sc': { status: 'available' },
            'south-vc': { status: 'available' },
            'south-np': { status: 'available' },
            'south-gmo': { status: 'available' },
            'south-mc': { status: 'available' },
            'south-cen': { status: 'available' },
            'south-ww': { status: 'available' },
            'south-noj': { status: 'available' },
            'south-vt': { status: 'unavailable' },
            'south-mw': { status: 'unavailable' },
            'south-wp': { status: 'unavailable' }
        })
    })

    it('draws one more railroad from the rest when the map adds a random starter', () => {
        expect(extraStarterPool(FIXTURE_BOARD)).toEqual(['south-vt', 'south-mw', 'south-wp'])
        expect(drawExtraStarter(FIXTURE_BOARD, { extraRandomStarter: true }, () => 0.5)).toBe(
            'south-mw'
        )
        const railroads = initialRailroads(FIXTURE_BOARD, 'south-mw')
        expect(railroads['south-mw']).toEqual({ status: 'available' })
        expect(railroads['south-vt']).toEqual({ status: 'unavailable' })
        expect(railroads['south-wp']).toEqual({ status: 'unavailable' })
        expect(
            Object.values(railroads).filter((railroad) => railroad?.status === 'available')
        ).toHaveLength(9)
    })

    it('draws nothing when no railroad is left outside the starting set', () => {
        expect(extraStarterPool(BOARD_MAPS.germany)).toEqual([])
        expect(
            drawExtraStarter(BOARD_MAPS.germany, { extraRandomStarter: true }, neverDrawn)
        ).toBeUndefined()
    })

    it('draws nothing on a map that adds no random starter', () => {
        expect(
            drawExtraStarter(FIXTURE_BOARD, { extraRandomStarter: false }, neverDrawn)
        ).toBeUndefined()
    })

    it('leaves every share unsold with its Charter on the $5 side', () => {
        const shares = initialShares(FIXTURE_BOARD)
        expect(Object.keys(shares)).toEqual(FIXTURE_BOARD.railroads.map((railroad) => railroad.id))
        for (const share of Object.values(shares)) {
            expect(share).toEqual({ charterFlipped: false })
        }
    })
})
