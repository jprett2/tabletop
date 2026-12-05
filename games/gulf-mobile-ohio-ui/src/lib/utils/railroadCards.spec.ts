import { describe, expect, it } from 'vitest'
import { assertExists } from '@tabletop/common'
import type { HydratedGulfMobileOhioGameState, RailroadId } from '@tabletop/gulf-mobile-ohio'
import { tableWhere } from '$lib/testing/scriptedPlay.js'
import {
    hydrated,
    startTable,
    useLargeBoard,
    type PlayedTable
} from '$lib/testing/sessionHarness.js'
import { railroadCards, type RailroadCardView } from './railroadCards.js'

useLargeBoard()

function cardOf(cards: RailroadCardView[], railroadId: RailroadId): RailroadCardView {
    const card = cards.find((candidate) => candidate.railroadId === railroadId)
    assertExists(card, `No card for ${railroadId}`)
    return card
}

function startCityNames(state: HydratedGulfMobileOhioGameState, railroadId: RailroadId): string {
    return state.board
        .railroad(railroadId)
        .startCityIds.map((cityId) => state.board.city(cityId).name)
        .join(' · ')
}

// A chartered railroad with a home city and its Common unsold, and one with both shares held.
function charteredRailroads(table: PlayedTable) {
    const state = hydrated(table)
    const chartered = state.board.railroads.filter(
        (railroad) => state.railroads[railroad.id]?.status === 'chartered'
    )
    return {
        state,
        withHome: chartered.find((railroad) => {
            const railroadState = state.railroads[railroad.id]
            return (
                railroadState?.status === 'chartered' &&
                railroadState.homeCityId !== undefined &&
                state.shares[railroad.id]?.commonHolderId === undefined
            )
        }),
        allSold: chartered.find((railroad) => {
            const shares = state.shares[railroad.id]
            return shares?.charterHolderId !== undefined && shares.commonHolderId !== undefined
        })
    }
}

describe('the railroad cards', () => {
    it('shows every railroad of the map in the map’s order, whatever the state', () => {
        const start = hydrated(startTable())
        const later = tableWhere((table) => charteredRailroads(table).allSold !== undefined)
        const order = start.board.railroads.map((railroad) => railroad.id)
        expect(railroadCards(start).map((card) => card.railroadId)).toEqual(order)
        expect(railroadCards(hydrated(later)).map((card) => card.railroadId)).toEqual(order)
    })

    it('draws an available railroad with both shares unsold, a $5 Charter and its start cities', () => {
        const state = hydrated(startTable())
        const available = state.board.railroads.filter(
            (railroad) => state.railroads[railroad.id]?.status === 'available'
        )
        expect(available.length).toBeGreaterThan(0)
        for (const railroad of available) {
            expect(cardOf(railroadCards(state), railroad.id)).toEqual({
                railroadId: railroad.id,
                abbreviation: railroad.abbreviation,
                status: 'available',
                colour: undefined,
                charterHolderId: undefined,
                commonHolderId: undefined,
                dividend: 5,
                place: startCityNames(state, railroad.id),
                plusOne: railroad.plusOne,
                pickable: false,
                inPlay: false
            })
        }
    })

    it('names a railroad not yet available by its start cities, with no dividend', () => {
        const state = hydrated(startTable())
        const unavailable = state.board.railroads.filter(
            (railroad) => state.railroads[railroad.id]?.status === 'unavailable'
        )
        expect(unavailable.length).toBeGreaterThan(0)
        for (const railroad of unavailable) {
            const card = cardOf(railroadCards(state), railroad.id)
            expect(card.status).toBe('unavailable')
            expect(card.dividend).toBeUndefined()
            expect(card.place).toBe(startCityNames(state, railroad.id))
            expect(card.place).toContain(' · ')
        }
    })

    it('draws a chartered railroad in its colour with its Charter’s holder, $5 and its home city', () => {
        const { state, withHome } = charteredRailroads(
            tableWhere((table) => charteredRailroads(table).withHome !== undefined)
        )
        assertExists(withHome, 'No chartered railroad with a home city')
        const railroadState = state.railroads[withHome.id]
        if (railroadState?.status !== 'chartered' || railroadState.homeCityId === undefined) {
            throw new Error('The railroad found is chartered with a home city')
        }
        const card = cardOf(railroadCards(state), withHome.id)
        expect(card.status).toBe('chartered')
        expect(card.colour).toBe(railroadState.colour)
        expect(card.charterHolderId).toBe(state.shares[withHome.id]?.charterHolderId)
        expect(card.charterHolderId).toBeDefined()
        expect(card.commonHolderId).toBeUndefined()
        expect(card.dividend).toBe(5)
        expect(card.place).toBe(state.board.city(railroadState.homeCityId).name)
    })

    it('turns the Charter to $3 once its Common is put up, and reads All sold with both held', () => {
        const { state, allSold } = charteredRailroads(
            tableWhere((table) => charteredRailroads(table).allSold !== undefined)
        )
        assertExists(allSold, 'No chartered railroad with both shares held')
        const card = cardOf(railroadCards(state), allSold.id)
        expect(card.commonHolderId).toBe(state.shares[allSold.id]?.commonHolderId)
        expect(card.commonHolderId).toBeDefined()
        expect(card.dividend).toBe(3)
        expect(card.place).toBe('All sold')
    })

    it('marks a railroad that adds one to its charter bonus', () => {
        const state = hydrated(startTable())
        const cards = railroadCards(state)
        const plusOne = state.board.railroads.filter((railroad) => railroad.plusOne)
        expect(plusOne.length).toBeGreaterThan(0)
        expect(cards.filter((card) => card.plusOne).map((card) => card.railroadId)).toEqual(
            plusOne.map((railroad) => railroad.id)
        )
    })

    it('edges the railroads the player may pick and the one in play', () => {
        const state = hydrated(startTable())
        const [first, second, third] = state.board.railroads.map((railroad) => railroad.id)
        const cards = railroadCards(state, { pickableIds: [first, second], inPlayId: third })
        expect(cards.filter((card) => card.pickable).map((card) => card.railroadId)).toEqual([
            first,
            second
        ])
        expect(cards.filter((card) => card.inPlay).map((card) => card.railroadId)).toEqual([third])
    })
})
