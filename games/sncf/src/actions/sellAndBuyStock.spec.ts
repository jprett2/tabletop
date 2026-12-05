import { getPrng, shuffle, type RandomFunction } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import { openingDraw } from '../data/playerCounts.js'
import { RAILROAD_IDS, type RailroadId } from '../data/railroads.js'
import { ActionType } from '../definition/actions.js'
import { SncfRuntime } from '../definition/runtime.js'
import { MachineState } from '../definition/states.js'
import type { Track } from '../model/gameState.js'
import { holdingOf, type Shares } from '../model/playerState.js'
import { emptyBoxCount } from '../rules/supply.js'
import { FIXTURE_SUBURB_HEXES } from '../testing/fixtureMap.js'
import {
    buildState,
    fixturePlayerIds,
    offeredTo,
    runAction,
    runActions,
    type StateRecipe
} from '../testing/fixtures.js'
import { cubeAccountingErrors } from '../testing/invariants.js'

vi.mock('../data/boardMaps.js', () => import('../testing/fixtureBoardMaps.js'))

// Each railroad in its suburb, as setup leaves it.
const SUBURB_STARTS: Track = Object.fromEntries(
    FIXTURE_SUBURB_HEXES.map((hexId, index) => [hexId, [RAILROAD_IDS[index]]])
)

// Dana, whose turn it is, holds her opening eight and a few more.
function trading(recipe: StateRecipe = {}) {
    return buildState({
        track: SUBURB_STARTS,
        shares: {
            dana: { 'railroad.blue': 3, 'railroad.green': 4, 'railroad.red': 1 },
            rhys: { 'railroad.red': 8 }
        },
        ...recipe
    })
}

function sell(railroadId: RailroadId) {
    return { type: ActionType.SellShare, playerId: 'dana', railroadId }
}

function buy(railroadId: RailroadId, count: 1 | 2) {
    return { type: ActionType.BuyShares, playerId: 'dana', railroadId, count }
}

describe('Sell and Buy Stock', () => {
    it('plays the rulebook’s example: sell one blue, buy two red (rules-interpretations: Sell, then buy)', () => {
        const state = trading()
        const [sold, bought] = runActions(state, [sell('railroad.blue'), buy('railroad.red', 2)])
        expect(sold.after.machineState).toBe(MachineState.Buying)
        expect(sold.after.trade).toEqual({ soldRailroadId: 'railroad.blue' })
        expect(sold.after.boxes['railroad.blue']).toBe(state.boxes['railroad.blue'] + 1)
        expect(sold.after.getPlayerState('dana').shareCount).toBe(7)

        const dana = bought.after.getPlayerState('dana')
        expect(dana.shares).toEqual({ 'railroad.blue': 2, 'railroad.green': 4, 'railroad.red': 3 })
        expect(dana.shareCount).toBe(9)
        expect(bought.after.boxes['railroad.red']).toBe(state.boxes['railroad.red'] - 2)
        expect(bought.after.trade).toBeUndefined()
        expect(bought.after.machineState).toBe(MachineState.ChoosingAction)
        expect(bought.after.activePlayerIds).toEqual(['rhys'])
        expect(cubeAccountingErrors(bought.after)).toEqual([])
    })

    it('removes a colour from the holding when its last share is sold', () => {
        const { after } = runAction(trading(), sell('railroad.red'))
        expect(after.getPlayerState('dana').shares).toEqual({
            'railroad.blue': 3,
            'railroad.green': 4
        })
    })

    it('refuses to buy the colour just sold (rules-interpretations: Not the colour just sold)', () => {
        const { after } = runAction(trading(), sell('railroad.blue'))
        expect(() => runAction(after, buy('railroad.blue', 1))).toThrow()
        expect(() => runAction(after, buy('railroad.red', 1))).not.toThrow()
    })

    it('buys two only when the box holds two', () => {
        const { after } = runAction(
            trading({ boxes: { 'railroad.yellow': 1 } }),
            sell('railroad.blue')
        )
        expect(() => runAction(after, buy('railroad.yellow', 2))).toThrow()
        expect(runAction(after, buy('railroad.yellow', 1)).after.boxes['railroad.yellow']).toBe(0)
    })

    it('lets a seat buy past the stock limit (rules-interpretations: Buying past the limit)', () => {
        // Fifteen is the four-player limit.
        const state = trading({
            shares: { dana: { 'railroad.blue': 8, 'railroad.green': 7 } }
        })
        const [, bought] = runActions(state, [sell('railroad.blue'), buy('railroad.red', 2)])
        expect(bought.after.getPlayerState('dana').shareCount).toBe(16)
    })

    it('never lowers a seat’s share count over a sale and a buy', () => {
        for (const count of [1, 2] as const) {
            const [, bought] = runActions(trading(), [
                sell('railroad.blue'),
                buy('railroad.red', count)
            ])
            expect(bought.after.getPlayerState('dana').shareCount).toBe(8 + count - 1)
        }
    })

    it('offers to sell only a colour the seat holds that leaves something to buy', () => {
        // Every box is empty but blue's, and Dana holds only blue: selling it leaves nothing.
        const emptyButBlue: StateRecipe = {
            shares: { dana: { 'railroad.blue': 8 } },
            boxes: {
                'railroad.red': 0,
                'railroad.green': 0,
                'railroad.yellow': 0,
                'railroad.purple': 0,
                'railroad.black': 0
            }
        }
        const state = trading(emptyButBlue)
        expect(offeredTo(state, 'dana')).not.toContain(ActionType.SellShare)
        expect(() => runAction(state, sell('railroad.blue'))).toThrow()
        expect(() => runAction(trading(), sell('railroad.yellow'))).toThrow()
        expect(offeredTo(trading(), 'dana')).toContain(ActionType.SellShare)
    })

    it('shows every seat the colours of each sale and purchase (rules-interpretations: What is hidden)', () => {
        const [sold, bought] = runActions(trading(), [
            sell('railroad.blue'),
            buy('railroad.red', 2)
        ])
        for (const action of [...sold.processed, ...bought.processed]) {
            const seen = SncfRuntime.visibility.actions.project(action, { kind: 'spectator' })
            expect(seen.type).toBe(action.type)
            expect(seen).toMatchObject({ railroadId: Reflect.get(action, 'railroadId') })
        }
    })
})

describe('a sale is always possible in France (Sell and Buy Stock, End of the Game)', () => {
    // A random France position at a turn's start: at most four empty boxes, else the game would be
    // over, and each seat holding at least its opening draw, as a sale and a buy never lower it.
    function randomPosition(random: RandomFunction) {
        const playerCount = 3 + Math.floor(random() * 4)
        const playerIds = fixturePlayerIds(playerCount)
        const draw = openingDraw(playerCount)
        const colours = [...RAILROAD_IDS]
        shuffle(colours, random)
        const emptied = new Set(colours.slice(0, Math.floor(random() * 5)))
        // Each colour's 31 cubes beyond its marker and its suburb start: in its box, or held. A box
        // that is not empty leaves at least five held, so the seats' draws can always be dealt.
        const held = RAILROAD_IDS.flatMap((railroadId) => {
            const boxed = emptied.has(railroadId) ? 0 : 1 + Math.floor(random() * 26)
            return Array.from({ length: 31 - boxed }, () => railroadId)
        })
        shuffle(held, random)
        const holdings = playerIds.map(() => held.splice(0, draw))
        for (const railroadId of held) {
            holdings[Math.floor(random() * playerCount)].push(railroadId)
        }
        const shares: Record<string, Shares> = Object.fromEntries(
            playerIds.map((playerId, seat) => [playerId, holdingOf(holdings[seat])])
        )
        const currentPlayerId = playerIds[Math.floor(random() * playerCount)]
        return {
            state: buildState({ playerCount, track: SUBURB_STARTS, shares, currentPlayerId }),
            currentPlayerId,
            draw
        }
    }

    it('offers the turn seat a sale in 300 random France positions', () => {
        const random = getPrng(17)
        for (let position = 0; position < 300; position++) {
            const { state, currentPlayerId, draw } = randomPosition(random)
            expect(cubeAccountingErrors(state)).toEqual([])
            expect(emptyBoxCount(state)).toBeLessThanOrEqual(4)
            expect(state.getPlayerState(currentPlayerId).shareCount).toBeGreaterThanOrEqual(draw)
            expect(offeredTo(state, currentPlayerId)).toContain(ActionType.SellShare)
        }
    })
})
