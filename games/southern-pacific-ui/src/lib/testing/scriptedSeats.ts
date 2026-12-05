import { MachineContext, assert, assertExists, type GameAction } from '@tabletop/common'
import {
    ActionType,
    HydratedSpGameState,
    MachineState,
    SpRuntime,
    type RailroadId
} from '@tabletop/southern-pacific'
import { act, hydrated, startTable, type PlayedTable } from './sessionHarness.js'

// How keen the scripted seats are on each kind of move, each a chance from 0 to 1. This picks
// among legal moves with a seeded roll to reach positions for tests and the harness; it is a test
// driver, not a player, and no seat of a real game uses it.
export type Leanings = {
    bid: number
    offerStock: number
    build: number
    buy: number
    counter: number
    accept: number
    dividend: number
    bullMarketOffer: number
}

export const EVEN: Leanings = {
    bid: 0.55,
    offerStock: 0.6,
    build: 0.8,
    buy: 0.35,
    counter: 0.4,
    accept: 0.4,
    dividend: 0.7,
    bullMarketOffer: 0.6
}

// Sells shares eagerly, so the game tends to end with every share held.
export const SELLS_SHARES: Leanings = {
    ...EVEN,
    bid: 0.7,
    offerStock: 0.95,
    build: 0.5,
    buy: 0.2,
    bullMarketOffer: 0.95
}

// Keeps money in the treasuries and builds, so the game tends to end with a railroad's cubes all
// placed.
export const LAYS_TRACK: Leanings = {
    ...EVEN,
    bid: 0.5,
    offerStock: 0.05,
    build: 1,
    buy: 0.05,
    dividend: 0,
    bullMarketOffer: 0.05
}

type Roll = () => number

// A small seeded generator (mulberry32), so a seed always plays the same game.
function seeded(seed: number): Roll {
    let a = seed >>> 0
    return () => {
        a = (a + 0x6d2b79f5) >>> 0
        let t = a
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

function pick<T>(roll: Roll, options: readonly T[]): T {
    assert(options.length > 0, 'There is something to pick')
    return options[Math.floor(roll() * options.length)]
}

function upTo(roll: Roll, most: number): number {
    return Math.floor(roll() * (most + 1))
}

type Move = Record<string, unknown> & { type: ActionType }

function bidOrPass(state: HydratedSpGameState, valid: string[], roll: Roll, lean: Leanings) {
    const playerId = onTheClockOf(state)
    if (
        valid.includes(ActionType.PlaceBid) &&
        (!valid.includes(ActionType.PassBid) || roll() < lean.bid)
    ) {
        const cash = state.getPlayerState(playerId).cash
        return {
            type: ActionType.PlaceBid,
            amount: Math.min(cash, state.smallestBid() + upTo(roll, 2))
        }
    }
    return { type: ActionType.PassBid }
}

function onTheClockOf(state: HydratedSpGameState): string {
    const [playerId] = state.activePlayerIds
    assertExists(playerId, `Nobody acts in ${state.machineState}`)
    return playerId
}

function buildOrBuy(state: HydratedSpGameState, valid: string[], roll: Roll, lean: Leanings): Move {
    const railroadId = state.operatingRailroadId()
    if (valid.includes(ActionType.BuildTrack) && roll() < lean.build) {
        return {
            type: ActionType.BuildTrack,
            railroadId,
            linkId: pick(roll, state.buildableLinks(railroadId))
        }
    }
    if (valid.includes(ActionType.OfferPurchase) && roll() < lean.buy) {
        return {
            type: ActionType.OfferPurchase,
            railroadId,
            linkId: pick(roll, state.buyableLinks(railroadId)),
            price: upTo(roll, state.railroad(railroadId).treasury)
        }
    }
    return { type: ActionType.FinishTrack, railroadId }
}

function answerSale(state: HydratedSpGameState, valid: string[], roll: Roll, lean: Leanings): Move {
    const treasury = state.railroad(state.operatingRailroadId()).treasury
    const current = state.currentSale().price
    const prices = Array.from({ length: treasury + 1 }, (_, amount) => amount).filter(
        (amount) => amount !== current
    )
    if (valid.includes(ActionType.CounterOffer) && prices.length > 0 && roll() < lean.counter) {
        return { type: ActionType.CounterOffer, price: pick(roll, prices) }
    }
    if (roll() < lean.accept) {
        return { type: ActionType.AcceptOffer }
    }
    return valid.includes(ActionType.WithdrawOffer)
        ? { type: ActionType.WithdrawOffer }
        : { type: ActionType.DeclineOffer }
}

// A legal move for the seat on the clock, rolled in the given leanings.
export function scriptedMove(state: HydratedSpGameState, roll: Roll, lean: Leanings): Move {
    const valid = SpRuntime.stateHandlers[state.machineState].validActionsForPlayer(
        onTheClockOf(state),
        new MachineContext({ gameConfig: {}, gameState: state })
    )
    assert(valid.length > 0, `Nobody has a move in ${state.machineState}`)
    switch (state.machineState) {
        case MachineState.InitialAuction:
        case MachineState.BullMarketAuction:
            return bidOrPass(state, valid, roll, lean)
        case MachineState.FreeBuild: {
            const railroadId: RailroadId = state.latestInitialAuctionRailroadId()
            return {
                type: ActionType.BuildTrack,
                railroadId,
                linkId: pick(roll, state.homeLinks(railroadId))
            }
        }
        case MachineState.OfferingStock: {
            if (state.auction !== undefined) {
                return bidOrPass(state, valid, roll, lean)
            }
            const railroadId = state.operatingRailroadId()
            return valid.includes(ActionType.OfferStock) && roll() < lean.offerStock
                ? { type: ActionType.OfferStock, railroadId }
                : { type: ActionType.SkipStep, railroadId }
        }
        case MachineState.BuildingTrack:
            return buildOrBuy(state, valid, roll, lean)
        case MachineState.SaleNegotiation:
            return answerSale(state, valid, roll, lean)
        case MachineState.PayingDividends: {
            const railroadId = state.operatingRailroadId()
            const most = state.maximumDividendPerShare(railroadId)
            // A treasury too small for $1 a share pays nothing; the roll is taken either way, so
            // a seed plays the same game as before up to there.
            const pays = roll() < lean.dividend && most > 0
            return {
                type: ActionType.PayDividends,
                railroadId,
                perShare: pays ? Math.max(1, upTo(roll, most)) : 0
            }
        }
        case MachineState.BullMarketOffer: {
            const railroadIds = state.railroads
                .filter((railroad) => state.unsoldShares(railroad.id) > 0)
                .map((railroad) => railroad.id)
            return railroadIds.length > 0 && roll() < lean.bullMarketOffer
                ? { type: ActionType.OfferBullShare, railroadId: pick(roll, railroadIds) }
                : { type: ActionType.PassOffer }
        }
        default:
            throw new Error(`Nobody moves in ${state.machineState}`)
    }
}

export type Position = (table: PlayedTable, state: HydratedSpGameState) => boolean

// Whether the game is over: no seat acts again.
export function isOver(table: PlayedTable): boolean {
    return table.state.result !== undefined
}

// Plays seeded games of scripted seats until one reaches the position, and returns that table:
// every move played through the engine, with every action that led to it.
export function tableWhere(
    position: Position,
    lean: Leanings = EVEN,
    { seats = 4, seeds = 400 }: { seats?: number; seeds?: number } = {}
): PlayedTable {
    for (let seed = 1; seed <= seeds; seed++) {
        const roll = seeded(seed)
        let table = startTable(seats)
        for (let step = 0; step < 2_000; step++) {
            if (position(table, hydrated(table))) {
                return table
            }
            if (isOver(table)) {
                break
            }
            table = act(table, scriptedMove(hydrated(table), roll, lean))
        }
    }
    throw new Error('No seeded game reached the position')
}

export function lastAction(table: PlayedTable): GameAction | undefined {
    return table.actions.at(-1)
}
