import { GameEngine, assertExists, getPrng, type RandomFunction } from '@tabletop/common'
import {
    ActionType,
    GulfMobileOhioRuntime,
    MachineState,
    auctionableCommonIds,
    buildLimits,
    charterableRailroadIds,
    homeOptions,
    leadingColours,
    legalPlacements,
    minimumBid,
    presidentialRailroadIds,
    treasuryOf,
    type HydratedGulfMobileOhioGameState
} from '@tabletop/gulf-mobile-ohio'
import {
    act,
    hydrated,
    onTheClock,
    startTable,
    type ActionFields,
    type PlayedTable
} from './sessionHarness.js'

// Scripted seats for the harness's scenarios and the specs: each picks among what the engine
// offers from a seeded stream, keen to build, and bids a little over the least. They are no player:
// nothing registers or offers them, and they play no better than chance.

const engine = new GameEngine(GulfMobileOhioRuntime)

const STOPS: readonly string[] = [ActionType.Pass, ActionType.FinishBuild, ActionType.DropOut]

function pick<T>(random: RandomFunction, options: readonly T[]): T {
    const option = options[Math.floor(random() * options.length)]
    assertExists(option, 'A scripted seat has nothing to choose from')
    return option
}

function fieldsFor(
    random: RandomFunction,
    state: HydratedGulfMobileOhioGameState,
    playerId: string,
    type: string
): ActionFields {
    switch (type) {
        case ActionType.CharterRailroad:
            return { type, railroadId: pick(random, charterableRailroadIds(state)) }
        case ActionType.AuctionCommon:
            return { type, railroadId: pick(random, auctionableCommonIds(state)) }
        case ActionType.PresidentialExpansion:
            return { type, railroadId: pick(random, presidentialRailroadIds(state, playerId)) }
        case ActionType.PlaceBid: {
            const least = minimumBid(state.bidding())
            const cash = state.getPlayerState(playerId).cash
            return { type, amount: Math.min(cash, Math.max(least, 9 + Math.floor(random() * 4))) }
        }
        case ActionType.ChooseColour:
            return { type, colour: pick(random, leadingColours(state)) }
        case ActionType.ChooseHome: {
            const building = state.building
            assertExists(building, 'No charter is in progress')
            return {
                type,
                cityId: pick(
                    random,
                    homeOptions(state.board, state, building.railroadId, treasuryOf(building))
                )
            }
        }
        case ActionType.PlaceCube: {
            const building = state.building
            assertExists(building, 'No build is in progress')
            const hexes = legalPlacements(
                state.board,
                state,
                building.railroadId,
                buildLimits(state, building)
            )
            return { type, hexId: pick(random, hexes) }
        }
        case ActionType.Pass:
        case ActionType.DropOut:
        case ActionType.FinishBuild:
            return { type }
        default:
            throw new Error(`A scripted seat is offered ${type}`)
    }
}

// One move by the seat on the clock: while anything else is offered, a stop (Pass, Finish build,
// Drop out) only now and then.
export function scriptedMove(table: PlayedTable, random: RandomFunction): PlayedTable {
    const playerId = onTheClock(table)
    const offered = engine.getValidActionTypesForPlayer(table.game, table.state, playerId)
    const others = offered.filter((type) => !STOPS.includes(type))
    const stops = offered.filter((type) => STOPS.includes(type))
    const type =
        others.length > 0 && (stops.length === 0 || random() > 0.15)
            ? pick(random, others)
            : pick(random, stops)
    return act(table, fieldsFor(random, hydrated(table), playerId, type))
}

// The first table the scripted seats reach where `found` holds, from a seeded game; each seed is
// tried in turn until one reaches it.
export function tableWhere(
    found: (table: PlayedTable) => boolean,
    {
        count = 4,
        seeds = 40,
        maxMoves = 600
    }: { count?: number; seeds?: number; maxMoves?: number } = {}
): PlayedTable {
    for (let seed = 1; seed <= seeds; seed++) {
        const random = getPrng(seed)
        let table = startTable(count)
        for (let move = 0; move < maxMoves; move++) {
            if (found(table)) return table
            if (table.state.machineState === MachineState.Ended) break
            table = scriptedMove(table, random)
        }
    }
    throw new Error('No scripted game reached the table asked for')
}
