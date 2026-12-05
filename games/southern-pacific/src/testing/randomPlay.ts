import {
    ActionSource,
    GameEngine,
    MachineContext,
    assert,
    assertExists,
    getPrng,
    type Game,
    type GameAction,
    type RandomFunction
} from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { SpRuntime } from '../definition/runtime.js'
import { MachineState } from '../definition/states.js'
import { HydratedSpGameState, type SpGameState } from '../model/gameState.js'
import { createGame } from './games.js'
import type { Move } from './table.js'

// How keen the seats of a test game are on each kind of move, each a chance from 0 to 1. This is
// a test driver that picks among legal moves at random; it is not a player.
export type PlayStyle = {
    offerStock: number
    build: number
    buy: number
    bid: number
    dividend: number
    bullMarketOffer: number
}

// Sells shares eagerly, so the game tends to end with every share held.
export const SHARE_SELLING: PlayStyle = {
    offerStock: 0.9,
    build: 0.5,
    buy: 0.4,
    bid: 0.6,
    dividend: 0.7,
    bullMarketOffer: 0.9
}

// Keeps money in the treasuries and builds, so the game tends to end with a railroad's cubes all
// on the board.
export const TRACK_LAYING: PlayStyle = {
    offerStock: 0.05,
    build: 1,
    buy: 0.1,
    bid: 0.5,
    dividend: 0,
    bullMarketOffer: 0.05
}

const engine = new GameEngine(SpRuntime)

function pick<T>(random: RandomFunction, options: readonly T[]): T {
    assert(options.length > 0, 'There is something to pick')
    return options[Math.floor(random() * options.length)]
}

function upTo(random: RandomFunction, most: number): number {
    return Math.floor(random() * (most + 1))
}

function bidOrPass(
    state: HydratedSpGameState,
    playerId: string,
    valid: string[],
    random: RandomFunction,
    style: PlayStyle
): Move {
    if (
        valid.includes(ActionType.PlaceBid) &&
        (!valid.includes(ActionType.PassBid) || random() < style.bid)
    ) {
        const cash = state.getPlayerState(playerId).cash
        const amount = Math.min(cash, state.smallestBid() + upTo(random, 2))
        return { type: ActionType.PlaceBid, amount }
    }
    return { type: ActionType.PassBid }
}

function buildOrBuy(
    state: HydratedSpGameState,
    valid: string[],
    random: RandomFunction,
    style: PlayStyle
): Move {
    const railroadId = state.operatingRailroadId()
    if (valid.includes(ActionType.BuildTrack) && random() < style.build) {
        return {
            type: ActionType.BuildTrack,
            railroadId,
            linkId: pick(random, state.buildableLinks(railroadId))
        }
    }
    if (valid.includes(ActionType.OfferPurchase) && random() < style.buy) {
        return {
            type: ActionType.OfferPurchase,
            railroadId,
            linkId: pick(random, state.buyableLinks(railroadId)),
            price: upTo(random, state.railroad(railroadId).treasury)
        }
    }
    return { type: ActionType.FinishTrack, railroadId }
}

function answerSale(state: HydratedSpGameState, valid: string[], random: RandomFunction): Move {
    const roll = random()
    if (valid.includes(ActionType.CounterOffer) && roll < 0.35) {
        const treasury = state.railroad(state.operatingRailroadId()).treasury
        const current = state.currentSale().price
        const price = pick(
            random,
            Array.from({ length: treasury + 1 }, (_, amount) => amount).filter(
                (amount) => amount !== current
            )
        )
        return { type: ActionType.CounterOffer, price }
    }
    if (roll < 0.65) {
        return { type: ActionType.AcceptOffer }
    }
    return valid.includes(ActionType.WithdrawOffer)
        ? { type: ActionType.WithdrawOffer }
        : { type: ActionType.DeclineOffer }
}

// A legal move for the player who acts now, chosen at random in the given style.
export function randomMove(
    state: HydratedSpGameState,
    playerId: string,
    random: RandomFunction,
    style: PlayStyle
): Move {
    const valid = SpRuntime.stateHandlers[state.machineState].validActionsForPlayer(
        playerId,
        new MachineContext({ gameConfig: {}, gameState: state })
    )
    assert(valid.length > 0, `${playerId} has no move in ${state.machineState}`)
    switch (state.machineState) {
        case MachineState.InitialAuction:
        case MachineState.BullMarketAuction:
            return bidOrPass(state, playerId, valid, random, style)
        case MachineState.FreeBuild: {
            const railroadId = state.latestInitialAuctionRailroadId()
            return {
                type: ActionType.BuildTrack,
                railroadId,
                linkId: pick(random, state.homeLinks(railroadId))
            }
        }
        case MachineState.OfferingStock: {
            if (state.auction !== undefined) {
                return bidOrPass(state, playerId, valid, random, style)
            }
            const railroadId = state.operatingRailroadId()
            return valid.includes(ActionType.OfferStock) && random() < style.offerStock
                ? { type: ActionType.OfferStock, railroadId }
                : { type: ActionType.SkipStep, railroadId }
        }
        case MachineState.BuildingTrack:
            return buildOrBuy(state, valid, random, style)
        case MachineState.SaleNegotiation:
            return answerSale(state, valid, random)
        case MachineState.PayingDividends: {
            const railroadId = state.operatingRailroadId()
            const most = state.maximumDividendPerShare(railroadId)
            return {
                type: ActionType.PayDividends,
                railroadId,
                perShare: random() < style.dividend ? upTo(random, most) : 0
            }
        }
        case MachineState.BullMarketOffer: {
            const railroadIds = state.railroads
                .filter((railroad) => state.unsoldShares(railroad.id) > 0)
                .map((railroad) => railroad.id)
            return random() < style.bullMarketOffer
                ? { type: ActionType.OfferBullShare, railroadId: pick(random, railroadIds) }
                : { type: ActionType.PassOffer }
        }
        default:
            throw new Error(`Nobody moves in ${state.machineState}`)
    }
}

export type Playthrough = {
    game: Game
    initial: SpGameState
    // Each processed action with the state it was processed from.
    history: { action: GameAction; before: SpGameState }[]
    final: SpGameState
}

// A whole game from the given seeds, every move chosen at random among the legal ones.
export function playThrough(
    count: number,
    masterSeed: string,
    moveSeed: number,
    style: PlayStyle,
    startingPositions?: string[]
): Playthrough {
    const game = createGame(count)
    const random = getPrng(moveSeed)
    const initial = engine.startGame(game, {
        masterSeed,
        ...(startingPositions === undefined
            ? {}
            : { startingPositions: { playerIds: startingPositions } })
    }).initialState
    const history: Playthrough['history'] = []
    let state = initial
    for (let step = 0; state.result === undefined; step++) {
        assert(step < 5000, 'The playthrough did not finish')
        const [playerId] = state.activePlayerIds
        assertExists(playerId, `Nobody acts in ${state.machineState}`)
        const move = randomMove(new HydratedSpGameState(state), playerId, random, style)
        const action: GameAction = {
            id: `move-${step}`,
            gameId: game.id,
            source: ActionSource.User,
            playerId,
            ...move
        }
        const result = engine.executeCanonicalAction({ game, state, action })
        let before = state
        for (const transition of result.actionCascade.transitions) {
            history.push({ action: transition.action, before })
            before = transition.after
        }
        state = result.updatedState
    }
    return { game, initial, history, final: state }
}
