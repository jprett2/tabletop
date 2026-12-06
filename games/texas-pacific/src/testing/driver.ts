import { ActionSource, assertExists, type GameAction, type Prng } from '@tabletop/common'
import { mapHex } from '../components/map.js'
import { RAILROAD_IDS } from '../components/railroads.js'
import { Decision } from '../components/rules.js'
import { HydratedGoWest } from '../actions/goWest.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { affordableOffers, availableDecisions } from '../model/economy.js'
import { buildChoices } from '../model/expansion.js'
import type { HydratedTexasPacificGameState } from '../model/gameState.js'
import { holdsShare } from '../model/network.js'
import { takeableRanches } from '../model/ranches.js'
import { minimumBid, smallestBid } from '../model/shareAuction.js'

// Tests only: the full-game specs drive seeded games with this. It is a test driver, never a
// player: nothing in the definition or the UI seats it, and the title has no AI player.

type MoveFields = Record<string, unknown> & { type: ActionType }

// An optional field the driver leaves empty is left out of the action.
function move(
    state: HydratedTexasPacificGameState,
    playerId: string,
    fields: MoveFields
): GameAction {
    const { type, ...rest } = fields
    const given = Object.entries(rest).filter(([, value]) => value !== undefined)
    return {
        id: `driver-${state.actionCount}`,
        gameId: state.gameId,
        source: ActionSource.User,
        playerId,
        type,
        ...Object.fromEntries(given)
    }
}

// One of the choices, or none with the given chance, drawn from the test's seeded stream.
function pick<T>(random: Prng, choices: readonly T[], noneChance = 0): T | undefined {
    if (choices.length === 0 || random.random() < noneChance) {
        return undefined
    }
    return choices[random.randInt(choices.length)]
}

function bid(state: HydratedTexasPacificGameState, playerId: string, random: Prng): GameAction {
    const smallest = smallestBid(state)
    const cash = state.getPlayerState(playerId).cash
    if (cash < smallest || random.random() < 0.5) {
        return move(state, playerId, { type: ActionType.PassBid })
    }
    const amount = Math.min(cash, smallest + random.randInt(3))
    return move(state, playerId, { type: ActionType.PlaceBid, amount })
}

// Leans to Track and Ranch, so that games reach the West, the T&P and the ranch end.
function chooseDecision(
    state: HydratedTexasPacificGameState,
    playerId: string,
    random: Prng
): Decision {
    const available = availableDecisions(state, state.getPlayerState(playerId).cash)
    const leaning = [Decision.Track, Decision.Ranch].filter((decision) =>
        available.includes(decision)
    )
    const decision = random.random() < 0.6 ? pick(random, leaning) : pick(random, available)
    const chosen = decision ?? pick(random, available)
    assertExists(chosen, 'A Decision is always available on a turn')
    return chosen
}

function decide(state: HydratedTexasPacificGameState, playerId: string, random: Prng): GameAction {
    switch (chooseDecision(state, playerId, random)) {
        case Decision.Stock: {
            const cash = state.getPlayerState(playerId).cash
            const railroadId = pick(random, affordableOffers(state, cash))
            assertExists(railroadId, 'Stock is offered only when some certificate is affordable')
            const amount = Math.min(cash, minimumBid(state, railroadId) + random.randInt(2))
            return move(state, playerId, { type: ActionType.ChooseStock, railroadId, amount })
        }
        case Decision.Ranch:
            return move(state, playerId, {
                type: ActionType.ChooseRanch,
                hexId: pick(random, takeableRanches(state), 0.1)
            })
        case Decision.Track: {
            const buildable = RAILROAD_IDS.filter((railroadId) => {
                const railroad = state.railroad(railroadId)
                return (
                    holdsShare(railroad, playerId) &&
                    !railroad.wentWest &&
                    buildChoices(state, railroadId, 0).length > 0
                )
            })
            return move(state, playerId, {
                type: ActionType.ChooseTrack,
                railroadId: pick(random, buildable, 0.1)
            })
        }
    }
}

// Leans to building west and to Go West once it is open.
function build(state: HydratedTexasPacificGameState, playerId: string, random: Prng): GameAction {
    const decision = state.trackDecision
    assertExists(decision, 'The driver is building without a Track Decision')
    if (HydratedGoWest.canGoWest(state, playerId) && random.random() < 0.6) {
        return move(state, playerId, { type: ActionType.GoWest })
    }
    const choices = buildChoices(state, decision.railroadId, decision.built.length)
    const westward = choices.toSorted((a, b) => mapHex(a).col - mapHex(b).col).slice(0, 1)
    const hexId = pick(random, random.random() < 0.85 ? westward : choices, 0.05)
    return hexId === undefined
        ? move(state, playerId, { type: ActionType.EndTrack })
        : move(state, playerId, { type: ActionType.BuildTrack, hexId })
}

// A legal move for the active player, chosen at random from the test's seeded stream.
export function driverMove(
    state: HydratedTexasPacificGameState,
    playerId: string,
    random: Prng
): GameAction {
    switch (state.machineState) {
        case MachineState.ShareBidding:
            return bid(state, playerId, random)
        case MachineState.ChoosingDecision:
            return decide(state, playerId, random)
        case MachineState.BuildingTrack:
            return build(state, playerId, random)
        case MachineState.ResolvingEvents:
        case MachineState.EndOfGame:
            throw Error(`The test driver cannot move in ${state.machineState}`)
    }
}
