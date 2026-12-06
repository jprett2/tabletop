import { ActionSource, Prng, assertExists, type GameAction } from '@tabletop/common'
import {
    ActionType,
    Decision,
    HydratedGoWest,
    MachineState,
    RAILROAD_IDS,
    affordableOffers,
    availableDecisions,
    buildChoices,
    holdsShare,
    mapHex,
    minimumBid,
    smallestBid,
    takeableRanches,
    type HydratedTexasPacificGameState
} from '@tabletop/texas-pacific'
import { hydrated, played, startTable, type PlayedTable } from './sessionHarness.js'

// Tests only: the harness's scenarios come from games this plays, every move through the engine.
// It is a test driver, never a player: nothing in the definition or the table seats it.

type MoveFields = Record<string, unknown> & { type: ActionType }

// How the driver leans: the chance of each kind of choice where it has one.
export type Leaning = {
    // Of choosing Track or Ranch over the other Decisions.
    trackOrRanch: number
    // Of taking a ranch when one is takeable.
    takeRanch: number
    // Of declaring Go West when it may.
    goWest: number
    // Of bidding rather than passing.
    bid: number
}

export const PLAIN_LEANING: Leaning = { trackOrRanch: 0.6, takeRanch: 0.9, goWest: 0.6, bid: 0.5 }

function move(state: HydratedTexasPacificGameState, playerId: string, fields: MoveFields) {
    const { type, ...rest } = fields
    const given = Object.entries(rest).filter(([, value]) => value !== undefined)
    const action: GameAction = {
        id: `scenario-${state.actionCount}`,
        gameId: state.gameId,
        source: ActionSource.User,
        playerId,
        type,
        ...Object.fromEntries(given)
    }
    return action
}

function pick<T>(random: Prng, choices: readonly T[]): T | undefined {
    return choices.length === 0 ? undefined : choices[random.randInt(choices.length)]
}

function bid(state: HydratedTexasPacificGameState, playerId: string, random: Prng, lean: Leaning) {
    const smallest = smallestBid(state)
    const cash = state.getPlayerState(playerId).cash
    if (cash < smallest || random.random() >= lean.bid) {
        return move(state, playerId, { type: ActionType.PassBid })
    }
    const amount = Math.min(cash, smallest + random.randInt(3))
    return move(state, playerId, { type: ActionType.PlaceBid, amount })
}

function decide(
    state: HydratedTexasPacificGameState,
    playerId: string,
    random: Prng,
    lean: Leaning
) {
    const cash = state.getPlayerState(playerId).cash
    const available = availableDecisions(state, cash)
    const leaning = [Decision.Track, Decision.Ranch].filter((one) => available.includes(one))
    const decision =
        (random.random() < lean.trackOrRanch ? pick(random, leaning) : undefined) ??
        pick(random, available)
    assertExists(decision, 'A Decision is always available on a turn')
    switch (decision) {
        case Decision.Stock: {
            const railroadId = pick(random, affordableOffers(state, cash))
            assertExists(railroadId, 'Stock is offered only when a certificate is affordable')
            const amount = Math.min(cash, minimumBid(state, railroadId) + random.randInt(2))
            return move(state, playerId, { type: ActionType.ChooseStock, railroadId, amount })
        }
        case Decision.Ranch: {
            const ranches = takeableRanches(state)
            const hexId = random.random() < lean.takeRanch ? pick(random, ranches) : undefined
            return move(state, playerId, { type: ActionType.ChooseRanch, hexId })
        }
        case Decision.Track: {
            const buildable = RAILROAD_IDS.filter((railroadId) => {
                const railroad = state.railroad(railroadId)
                return (
                    holdsShare(railroad, playerId) &&
                    !railroad.wentWest &&
                    buildChoices(state, railroadId, 0).length > 0
                )
            })
            const railroadId = pick(random, buildable)
            return move(state, playerId, { type: ActionType.ChooseTrack, railroadId })
        }
    }
}

// Builds westward most of the time, and declares Go West when it leans to.
function build(
    state: HydratedTexasPacificGameState,
    playerId: string,
    random: Prng,
    lean: Leaning
) {
    const decision = state.trackDecision
    assertExists(decision, 'Building without a Track Decision')
    if (HydratedGoWest.canGoWest(state, playerId) && random.random() < lean.goWest) {
        return move(state, playerId, { type: ActionType.GoWest })
    }
    const choices = buildChoices(state, decision.railroadId, decision.built.length)
    const westward = choices.toSorted((a, b) => mapHex(a).col - mapHex(b).col)
    const hexId = random.random() < 0.85 ? westward[0] : pick(random, choices)
    return hexId === undefined
        ? move(state, playerId, { type: ActionType.EndTrack })
        : move(state, playerId, { type: ActionType.BuildTrack, hexId })
}

// A legal move for the player on the clock, from the seeded stream.
export function scenarioMove(
    state: HydratedTexasPacificGameState,
    playerId: string,
    random: Prng,
    lean: Leaning = PLAIN_LEANING
): GameAction {
    switch (state.machineState) {
        case MachineState.ShareBidding:
            return bid(state, playerId, random, lean)
        case MachineState.ChoosingDecision:
            return decide(state, playerId, random, lean)
        case MachineState.BuildingTrack:
            return build(state, playerId, random, lean)
        case MachineState.ResolvingEvents:
        case MachineState.EndOfGame:
            throw Error(`The scenario driver cannot move in ${state.machineState}`)
    }
}

const MOST_ACTIONS = 3000

// The first position, after any action of a seeded game, where `found` holds; the seeds are
// tried in turn.
export function tableWhere(
    found: (table: PlayedTable, state: HydratedTexasPacificGameState) => boolean,
    {
        seats = 4,
        lean = PLAIN_LEANING,
        seeds = 200
    }: Partial<{
        seats: number
        lean: Leaning
        seeds: number
    }> = {}
): PlayedTable {
    for (let seed = 1; seed <= seeds; seed++) {
        const random = new Prng({ seed, invocations: 0 })
        let table = startTable(seats)
        while (table.state.result === undefined && table.actions.length < MOST_ACTIONS) {
            const state = hydrated(table)
            const [playerId] = state.activePlayerIds
            assertExists(playerId, `Nobody can act in ${state.machineState}`)
            table = played(table, scenarioMove(state, playerId, random, lean))
            if (found(table, hydrated(table))) return table
        }
    }
    throw Error('No seeded game reached the position')
}
