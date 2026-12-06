import { describe, expect, it } from 'vitest'
import { assertExists } from '@tabletop/common'
import {
    ALBUQUERQUE,
    DALLAS,
    GALVESTON,
    LITTLE_ROCK,
    MAP_HEXES,
    NEW_ORLEANS,
    WICHITA,
    hexIdAt,
    isWestHex,
    neighboringHexes
} from '../components/map.js'
import {
    RAILROAD_IDS,
    RailroadId,
    buildableCubes,
    startCityRailroad
} from '../components/railroads.js'
import { Table } from '../testing/table.js'
import type { HydratedTexasPacificGameState } from './gameState.js'
import {
    buildChoices,
    buildCost,
    buildRefusal,
    canEnter,
    entryRefusal,
    frontier
} from './expansion.js'
import { occupants, railroadIncome } from './network.js'

function hexAt(col: number, row: number): string {
    const id = hexIdAt(col, row)
    assertExists(id, `No hex at column ${col}, row ${row}`)
    return id
}

// Fort Worth sits beside Dallas; the hex north of Dallas too.
const FORT_WORTH = 'fort-worth'
const NORTH_OF_DALLAS = hexAt(11, 3)
const GRAY_WEST = hexAt(0, 3)

function fresh(): HydratedTexasPacificGameState {
    return new Table(4).hydrated
}

function openTexasPacific(state: HydratedTexasPacificGameState) {
    state.railroad(RailroadId.TP).track.push(DALLAS)
}

describe('the cost of a track (Track Decision)', () => {
    it('is $2, $4, $6, $8 or $10 as 0 to 4 railroads are already in the hex', () => {
        const state = fresh()
        openTexasPacific(state)
        const hex = NORTH_OF_DALLAS
        const costs = [buildCost(state, RailroadId.TP, hex)]
        for (const id of [RailroadId.GHH, RailroadId.KATY, RailroadId.MP, RailroadId.SP]) {
            state.railroad(id).track.push(hex)
            costs.push(buildCost(state, RailroadId.TP, hex))
        }
        expect(costs).toEqual([2, 4, 6, 8, 10])
    })
})

describe('the cost of a West hex (Go West; rulings: West hexes)', () => {
    it('is that of any other hex: $2, and $2 more for each railroad already there', () => {
        const state = fresh()
        for (const hexId of [ALBUQUERQUE, GRAY_WEST]) {
            expect(isWestHex(hexId)).toBe(true)
            expect(buildCost(state, RailroadId.GHH, hexId)).toBe(2)
            state.railroad(RailroadId.KATY).track.push(hexId)
            expect(buildCost(state, RailroadId.GHH, hexId)).toBe(4)
        }
    })
})

describe('where a railroad may build (Track Decision; rulings: connection, barred hexes)', () => {
    it('is next to a hex already holding its own cube', () => {
        const state = fresh()
        expect([...frontier(state, RailroadId.KATY)].sort()).toEqual(
            [...neighboringHexes(WICHITA)].sort()
        )
        expect(entryRefusal(state, RailroadId.KATY, DALLAS)).toBe(
            'New track must be next to the railroad’s own track'
        )
        state.railroad(RailroadId.KATY).track.push(NORTH_OF_DALLAS)
        expect(frontier(state, RailroadId.KATY)).toContain(DALLAS)
    })

    it('never puts a second cube in a hex the railroad already holds', () => {
        const state = fresh()
        state.railroad(RailroadId.KATY).track.push(NORTH_OF_DALLAS)
        expect(entryRefusal(state, RailroadId.KATY, NORTH_OF_DALLAS)).toBe(
            'The railroad is already there'
        )
        expect(entryRefusal(state, RailroadId.KATY, WICHITA)).toBe('The railroad is already there')
        expect(frontier(state, RailroadId.KATY)).not.toContain(NORTH_OF_DALLAS)
    })

    it('bars Galveston, Wichita, Little Rock and New Orleans to every railroad but their own, the T&P included', () => {
        for (const startCity of [GALVESTON, WICHITA, LITTLE_ROCK, NEW_ORLEANS]) {
            const owner = startCityRailroad(startCity)
            for (const id of RAILROAD_IDS.filter((candidate) => candidate !== owner)) {
                const state = fresh()
                state.railroad(id).track.push(neighboringHexes(startCity)[0])
                expect(entryRefusal(state, id, startCity)).toBe(
                    'No railroad may enter another railroad’s start city'
                )
                expect(frontier(state, id)).not.toContain(startCity)
            }
        }
    })

    it('never bars Dallas: the Katy enters it before the T&P opens and gains 2', () => {
        const state = fresh()
        state.railroad(RailroadId.KATY).track.push(NORTH_OF_DALLAS)
        expect(canEnter(state, RailroadId.KATY, DALLAS)).toBe(true)
        expect(buildCost(state, RailroadId.KATY, DALLAS)).toBe(2)
        const before = railroadIncome(state, RailroadId.KATY)
        state.railroad(RailroadId.KATY).track.push(DALLAS)
        expect(railroadIncome(state, RailroadId.KATY)).toBe(before + 2)
    })

    it('lets the T&P’s opening cube join the Katy in Dallas, and a later entry costs by both', () => {
        const state = fresh()
        state.railroad(RailroadId.KATY).track.push(NORTH_OF_DALLAS, DALLAS)
        openTexasPacific(state)
        expect(occupants(state, DALLAS)).toEqual([RailroadId.KATY, RailroadId.TP])
        state.railroad(RailroadId.MP).track.push(FORT_WORTH)
        expect(canEnter(state, RailroadId.MP, DALLAS)).toBe(true)
        expect(buildCost(state, RailroadId.MP, DALLAS)).toBe(6)
    })

    it('starts the T&P’s track only when it opens', () => {
        const state = fresh()
        expect(frontier(state, RailroadId.TP)).toEqual([])
        openTexasPacific(state)
        expect([...frontier(state, RailroadId.TP)].sort()).toEqual(
            [...neighboringHexes(DALLAS)].sort()
        )
    })

    it('refuses a hex that is not on the board', () => {
        expect(entryRefusal(fresh(), RailroadId.KATY, 'atlantis')).toBe('There is no such hex')
    })
})

describe('building a track (Track Decision)', () => {
    function katyBesideDallas(treasury: number): HydratedTexasPacificGameState {
        const state = fresh()
        const katy = state.railroad(RailroadId.KATY)
        katy.track.push(NORTH_OF_DALLAS)
        katy.treasury = treasury
        return state
    }

    it('is paid from the treasury, which must cover the cost', () => {
        expect(buildRefusal(katyBesideDallas(2), RailroadId.KATY, DALLAS, 0)).toBeUndefined()
        expect(buildRefusal(katyBesideDallas(1), RailroadId.KATY, DALLAS, 0)).toBe(
            'The treasury cannot pay $2'
        )
    })

    it('stops at 3 track in one Track Decision', () => {
        const state = katyBesideDallas(20)
        expect(buildRefusal(state, RailroadId.KATY, DALLAS, 2)).toBeUndefined()
        expect(buildRefusal(state, RailroadId.KATY, DALLAS, 3)).toBe(
            'A Track Decision builds at most three track'
        )
        expect(buildChoices(state, RailroadId.KATY, 3)).toEqual([])
    })

    it('has no limit for the T&P but its cubes and treasury', () => {
        const state = fresh()
        openTexasPacific(state)
        state.railroad(RailroadId.TP).treasury = 20
        expect(buildRefusal(state, RailroadId.TP, FORT_WORTH, 9)).toBeUndefined()
    })

    it('needs a cube left to build', () => {
        const state = katyBesideDallas(20)
        const katy = state.railroad(RailroadId.KATY)
        const elsewhere = MAP_HEXES.map((hex) => hex.id).filter(
            (hexId) => !katy.track.includes(hexId) && hexId !== DALLAS
        )
        katy.track.push(...elsewhere.slice(0, buildableCubes(RailroadId.KATY) - 1))
        expect(katy.track.length - 1).toBe(buildableCubes(RailroadId.KATY))
        expect(buildRefusal(state, RailroadId.KATY, DALLAS, 0)).toBe(
            'The railroad has no track left to build'
        )
    })

    it('is never open to a railroad gone West', () => {
        const state = katyBesideDallas(20)
        state.railroad(RailroadId.KATY).wentWest = true
        expect(buildRefusal(state, RailroadId.KATY, DALLAS, 0)).toBe(
            'The railroad has no track left to build'
        )
        expect(buildChoices(state, RailroadId.KATY, 0)).toEqual([])
    })

    it('offers the legal hexes the treasury can pay for', () => {
        const state = katyBesideDallas(2)
        state.railroad(RailroadId.MP).track.push(DALLAS)
        const choices = buildChoices(state, RailroadId.KATY, 0)
        expect(choices).not.toContain(DALLAS)
        expect(choices.length).toBeGreaterThan(0)
        for (const hexId of choices) {
            expect(buildCost(state, RailroadId.KATY, hexId)).toBe(2)
        }
    })
})
