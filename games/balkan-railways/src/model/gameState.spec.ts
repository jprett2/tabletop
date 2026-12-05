import { describe, expect, it } from 'vitest'
import { BALKAN_MAP } from '../data/balkanMap.js'
import { BUSINESS_INTERESTS } from '../data/cards.js'
import type { HexId } from '../data/hexes.js'
import { freshState, stateWith, stateWithPlayers } from '../testing/fixtures.js'
import {
    BalkanRailwaysGameStateValidator,
    HydratedBalkanRailwaysGameState,
    type TrackCube
} from './gameState.js'

const [firstHex, secondHex, thirdHex] = BALKAN_MAP.hexes.map((hex) => hex.id)

function cube(hexId: HexId, playerId: string, order: number): TrackCube {
    return { hexId, playerId, order }
}

describe('the game state', () => {
    it('dehydrates and hydrates a game in progress unchanged', () => {
        const [card] = BUSINESS_INTERESTS
        const state = stateWith({
            track: [cube(firstHex, 'dana', 1), cube(firstHex, 'rhys', 2)],
            buildLimit: 5,
            builtThisTurn: true,
            cards: { [card.id]: { playerId: 'ann', faceUp: true } },
            out: ['tovah'],
            orientExpress: {
                playerId: 'dana',
                route: [{ playerId: 'dana', hexIds: [firstHex] }]
            }
        })
        const dehydrated = state.dehydrate()
        expect(
            new HydratedBalkanRailwaysGameState(structuredClone(dehydrated)).dehydrate()
        ).toEqual(dehydrated)
        expect(JSON.parse(JSON.stringify(dehydrated))).toEqual(dehydrated)
        expect(BalkanRailwaysGameStateValidator.Check(dehydrated)).toBe(true)
    })

    it('refuses a second cube of one player in a hex (rules-interpretations.md, One cube per player per hex)', () => {
        expect(() =>
            stateWith({ track: [cube(firstHex, 'dana', 1), cube(firstHex, 'dana', 2)] })
        ).toThrow()
    })

    it('refuses two placements with one order', () => {
        expect(() =>
            stateWith({ track: [cube(firstHex, 'dana', 1), cube(secondHex, 'rhys', 1)] })
        ).toThrow()
    })

    it('refuses track off the board, and a card the game does not have', () => {
        expect(() => stateWith({ track: [cube('hex.99-99', 'dana', 1)] })).toThrow()
        expect(() =>
            stateWith({ cards: { 'card.nowhere': { playerId: 'dana', faceUp: true } } })
        ).toThrow()
    })

    it('keeps the build limit between 3 and 8 and loans between 0 and 16', () => {
        expect(() => stateWith({ buildLimit: 2 })).toThrow()
        expect(() => stateWith({ buildLimit: 9 })).toThrow()
        const players = freshState(4).dehydrate().players
        expect(() => stateWith({ players: players.map((p) => ({ ...p, loans: 17 })) })).toThrow()
    })
})

describe('derived player figures', () => {
    it('leaves 29 cubes in each supply at setup (rules-interpretations.md, Cubes)', () => {
        const state = freshState(4)
        for (const player of state.players) {
            expect(state.supplyOf(player.playerId)).toBe(29)
        }
    })

    it('takes track and each income marker past the first out of the supply', () => {
        const players = freshState(4)
            .dehydrate()
            .players.map((player) =>
                player.playerId === 'dana' ? { ...player, incomeMarkers: 3 } : player
            )
        const state = stateWith({
            players,
            track: [
                cube(firstHex, 'dana', 1),
                cube(secondHex, 'dana', 2),
                cube(thirdHex, 'dana', 3),
                cube(firstHex, 'rhys', 4)
            ]
        })
        expect(state.supplyOf('dana')).toBe(24)
        expect(state.supplyOf('rhys')).toBe(28)
        expect(state.supplyOf('ann')).toBe(29)
    })

    it.each([
        [0, 0, false],
        [6, 7, false],
        [15, 19, false],
        [16, 25, true]
    ])(
        'charges interest at %i loans of $%i, insolvent only at 16 (loans and interest)',
        (loans, interest, insolvent) => {
            const players = freshState(4)
                .dehydrate()
                .players.map((player) => ({ ...player, loans }))
            const [player] = stateWith({ players }).players
            expect(player.interestDue).toBe(interest)
            expect(player.isInsolvent).toBe(insolvent)
        }
    )
})

describe('raising income (rules-interpretations.md, Cubes)', () => {
    it('takes the marker past $20 out of the player’s supply', () => {
        const state = stateWithPlayers({ dana: { income: 18 } })
        expect(state.raiseIncome('dana', 5)).toEqual({
            income: 23,
            incomeMarkers: 2,
            gained: 5,
            markersTaken: 1
        })
        expect(state.getPlayerState('dana')).toMatchObject({ income: 23, incomeMarkers: 2 })
        expect(state.supplyOf('dana')).toBe(28)
    })

    it('keeps income at $20 for a player whose supply is empty', () => {
        const track = BALKAN_MAP.hexes
            .slice(0, 29)
            .map((hex, index) => cube(hex.id, 'dana', index + 1))
        const state = stateWithPlayers({ dana: { income: 18 } }, { track })
        expect(state.raiseIncome('dana', 5).income).toBe(20)
        expect(state.getPlayerState('dana')).toMatchObject({ income: 20, incomeMarkers: 1 })
    })
})
