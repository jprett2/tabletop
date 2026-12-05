import { describe, expect, it } from 'vitest'
import {
    AuctionType,
    HydratedRoundManager,
    HydratedTurnManager,
    PassableBidding
} from '@tabletop/common'
import { RailroadId } from '../maps/types.js'
import { startGame } from '../testing/games.js'
import { AuctionKind } from './auction.js'
import { HydratedSpGameState, SpGameStateValidator, type SpGameState } from './gameState.js'
import { HydratedSpPlayerState } from './playerState.js'
import { SaleParty } from './sale.js'

function roundTrip(state: SpGameState): SpGameState {
    return new HydratedSpGameState(structuredClone(state)).dehydrate()
}

// A position with every optional part present: a railroad mid-operation waiting on a sale
// answer, an open auction, the Bull Market under way and its card held.
function filledState(): SpGameState {
    const state = startGame(4)
    const [dana, rhys, ann] = state.turnManager.turnOrder
    state.railroads[0] = {
        id: RailroadId.SP,
        treasury: 12,
        owners: [dana, dana, rhys],
        presidentId: dana
    }
    state.railroads[3] = { id: RailroadId.MKT, treasury: 4, owners: [rhys], presidentId: rhys }
    state.links = [
        { linkId: 'beaumont~houston', railroadId: RailroadId.SP },
        { linkId: 'mcalester~sherman', railroadId: RailroadId.MKT }
    ]
    state.bullMarketHolderId = ann
    state.auction = {
        kind: AuctionKind.OfferStock,
        railroadId: RailroadId.SP,
        bidding: PassableBidding.open('SP-9', [dana, rhys, ann], dana, 0)
    }
    state.operation = { railroadId: RailroadId.SP, built: 1, bought: 0 }
    state.sale = { linkId: 'mcalester~sherman', price: 9, awaiting: SaleParty.Seller }
    state.bullMarket = { actedPlayerIds: [ann] }
    return state
}

describe('Southern Pacific game state', () => {
    it('round-trips a freshly initialised game through dehydrate and hydrate without loss', () => {
        const state = startGame(4)
        expect(SpGameStateValidator.Check(state)).toBe(true)
        expect(roundTrip(state)).toEqual(state)
    })

    it('hydrates the players, the turn manager and the round manager as their classes', () => {
        const hydrated = new HydratedSpGameState(startGame(4))
        expect(hydrated.players.every((player) => player instanceof HydratedSpPlayerState)).toBe(
            true
        )
        expect(hydrated.turnManager).toBeInstanceOf(HydratedTurnManager)
        expect(hydrated.roundManager).toBeInstanceOf(HydratedRoundManager)
    })

    it('round-trips a position with every optional part present without loss', () => {
        const state = filledState()
        expect(SpGameStateValidator.Check(state)).toBe(true)
        expect(roundTrip(state)).toEqual(state)
    })

    it('round-trips a once-around Bull Market auction without loss', () => {
        const state = filledState()
        const [dana, rhys, ann] = state.turnManager.turnOrder
        state.auction = {
            kind: AuctionKind.BullMarket,
            railroadId: RailroadId.MKT,
            bidding: {
                id: 'MKT-12',
                type: AuctionType.OnceAround,
                auctioneerId: ann,
                participants: [
                    { playerId: dana, bid: 4, passed: false },
                    { playerId: rhys, passed: true },
                    { playerId: ann, passed: false }
                ],
                highBid: 4
            }
        }
        expect(SpGameStateValidator.Check(state)).toBe(true)
        expect(roundTrip(state)).toEqual(state)
    })

    it('derives a railroad’s build targets from its own treasury: none below $5', () => {
        const hydrated = new HydratedSpGameState(startGame(4))
        expect(hydrated.buildableLinks(RailroadId.SP)).toEqual([])
        hydrated.railroad(RailroadId.SP).treasury = 5
        expect(hydrated.buildableLinks(RailroadId.SP)).toEqual(hydrated.homeLinks(RailroadId.SP))
        expect(hydrated.buildableLinks(RailroadId.SP)).toContain('beaumont~houston')
    })

    it('stores nothing derived: no income, reach, cubes left or city values', () => {
        const state = filledState()
        expect(Object.keys(state).sort()).toEqual(
            [
                'actionChecksum',
                'actionCount',
                'activePlayerIds',
                'auction',
                'bullMarket',
                'bullMarketHolderId',
                'gameId',
                'id',
                'links',
                'machineState',
                'masterSeed',
                'operation',
                'players',
                'prng',
                'protectedPrng',
                'railroads',
                'result',
                'roundManager',
                'sale',
                'seed',
                'southernPacificRevision',
                'startPlayerId',
                'systemVersion',
                'turnManager',
                'winningPlayerIds'
            ].sort()
        )
        expect(Object.keys(state.railroads[0]).sort()).toEqual(
            ['id', 'owners', 'presidentId', 'treasury'].sort()
        )
        expect(Object.keys(state.players[0]).sort()).toEqual(['cash', 'color', 'playerId'])
        expect(Object.keys(state.links[0]).sort()).toEqual(['linkId', 'railroadId'])
        expect(Object.keys(state.operation ?? {}).sort()).toEqual(['bought', 'built', 'railroadId'])
    })
})
