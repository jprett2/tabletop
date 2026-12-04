import { HexOrientation } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { BoardMap, type MapDefinition } from '../data/boardMap.js'
import { DISTRICT_IDS } from '../data/coloradoMap.js'
import { hexIdAt } from '../data/hexes.js'
import type { Track } from '../model/gameState.js'
import { freshState } from '../testing/fixtures.js'
import { districtsReached, endTriggersAtRoundEnd, everyDistrictReached } from './endOfGame.js'

// One hex for each of the ten districts, in a row.
const DISTRICTS_MAP: MapDefinition = {
    orientation: HexOrientation.Pointy,
    hexes: DISTRICT_IDS.map((districtId, q) => ({
        id: hexIdAt({ q, r: 0 }),
        terrain: 'district',
        districtId
    })),
    impassable: []
}

const board = new BoardMap(DISTRICTS_MAP)

const everyDistrict: Track = Object.fromEntries(
    DISTRICT_IDS.map((_, q) => [hexIdAt({ q, r: 0 }), ['railroad.blue']])
)

function midRound() {
    const state = freshState(3)
    for (const player of state.players) {
        player.holdings = { ouray: 1 }
        player.vp = 40
    }
    return state
}

describe('the end check at the end of a round', () => {
    it('finds no condition in a game that goes on', () => {
        expect(endTriggersAtRoundEnd(board, midRound())).toEqual([])
    })

    it('ends at 60 victory points exactly (rules-interpretations: Sixty VP)', () => {
        const state = midRound()
        state.getPlayerState('rhys').vp = 59
        expect(endTriggersAtRoundEnd(board, state)).toEqual([])
        state.getPlayerState('rhys').vp = 60
        expect(endTriggersAtRoundEnd(board, state)).toEqual(['sixty-vp'])
        state.getPlayerState('rhys').vp = 73
        expect(endTriggersAtRoundEnd(board, state)).toEqual(['sixty-vp'])
    })

    it('ends when a player has no claims left in Holdings', () => {
        const state = midRound()
        state.getPlayerState('ann').holdings = {}
        expect(endTriggersAtRoundEnd(board, state)).toEqual(['empty-holdings'])
    })

    it('ends when a Build this round could not spend all its points, as recorded', () => {
        const state = midRound()
        state.endTriggers = ['could-not-spend']
        expect(endTriggersAtRoundEnd(board, state)).toEqual(['could-not-spend'])
    })

    it('ends when every mine district holds a railroad, not while one is unreached', () => {
        const state = midRound()
        const allButLast: Track = { ...everyDistrict }
        delete allButLast[hexIdAt({ q: DISTRICT_IDS.length - 1, r: 0 })]
        expect(everyDistrictReached(board, allButLast)).toBe(false)
        state.track = allButLast
        expect(endTriggersAtRoundEnd(board, state)).toEqual([])

        expect(everyDistrictReached(board, everyDistrict)).toBe(true)
        state.track = everyDistrict
        expect(endTriggersAtRoundEnd(board, state)).toEqual(['every-district-reached'])
    })

    it('reads the districts reached from the board’s district hexes holding a railroad', () => {
        const track: Track = {
            [hexIdAt({ q: 4, r: 0 })]: ['railroad.blue'],
            [hexIdAt({ q: 0, r: 0 })]: ['railroad.red', 'railroad.blue']
        }
        expect(districtsReached(board, track)).toEqual([DISTRICT_IDS[0], DISTRICT_IDS[4]])
        expect(districtsReached(board, {})).toEqual([])
    })

    it('finds no district reached on a board that has no district hexes yet', () => {
        const unmapped = new BoardMap({ ...DISTRICTS_MAP, hexes: [] })
        expect(districtsReached(unmapped, {})).toEqual([])
        expect(everyDistrictReached(unmapped, {})).toBe(false)
        expect(endTriggersAtRoundEnd(unmapped, midRound())).toEqual([])
    })

    it('lists every condition met, in a fixed order', () => {
        const state = midRound()
        state.getPlayerState('dana').vp = 64
        state.getPlayerState('dana').holdings = {}
        state.endTriggers = ['could-not-spend']
        state.track = everyDistrict
        expect(endTriggersAtRoundEnd(board, state)).toEqual([
            'sixty-vp',
            'empty-holdings',
            'could-not-spend',
            'every-district-reached'
        ])
    })
})
