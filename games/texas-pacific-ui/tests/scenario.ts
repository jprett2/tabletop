import { expect, type Page } from '@playwright/test'
import {
    ActionSource,
    GameEngine,
    PlayerStatus,
    assertExists,
    createCallGameAction,
    createGameFork,
    scenarioJson,
    type CallBallot,
    type Game,
    type GameAction
} from '@tabletop/common'
import {
    ActionType,
    DALLAS,
    Decision,
    Definition,
    HydratedTexasPacificGameState,
    MachineState,
    RailroadId,
    TexasPacificRuntime,
    smallestBid,
    type TexasPacificGameState
} from '@tabletop/texas-pacific'
import { exposeSession, settle, table } from './table.js'

// A position deep in a game, played through the engine (with edits in place of moves that would
// reach it), loaded into the harness as a scenario file.

const engine = new GameEngine(TexasPacificRuntime)

export type Position = { game: Game; state: TexasPacificGameState; actions: GameAction[] }

const SEATS: readonly string[] = ['Dana', 'Rhys', 'Ann', 'Tovah']

// A new game of the named seats, each seat's id its name in lower case.
export function startPosition(seats: readonly string[] = SEATS): Position {
    const game: Game = {
        ...TexasPacificRuntime.initializer.initializeGame(
            {
                id: 'texas-pacific-scenario',
                typeId: Definition.info.id,
                ownerId: 'owner',
                seed: 11,
                config: {},
                players: seats.map((name) => ({
                    id: name.toLowerCase(),
                    name,
                    isHuman: true,
                    status: PlayerStatus.Joined
                }))
            },
            Definition
        ),
        hotseat: true
    }
    const { initialState } = engine.startGame(game, {
        masterSeed: '0123456789abcdef0123456789abcdef'
    })
    return { game, state: initialState, actions: [] }
}

type ActionFields = Record<string, unknown> & { type: ActionType }

// The player on the clock takes the action.
export function act(position: Position, fields: ActionFields): Position {
    const [playerId] = position.state.activePlayerIds
    assertExists(playerId, `No player is on the clock in ${position.state.machineState}`)
    const result = engine.executeAction({
        action: {
            id: `a-${position.state.actionCount}`,
            gameId: position.state.gameId,
            source: ActionSource.User,
            playerId,
            ...fields
        },
        state: position.state,
        game: position.game
    })
    return {
        ...position,
        state: result.updatedState,
        actions: [...position.actions, ...result.processedActions]
    }
}

export function edited(
    position: Position,
    change: (state: HydratedTexasPacificGameState) => void
): Position {
    const state = new HydratedTexasPacificGameState(structuredClone(position.state))
    change(state)
    return { ...position, state: state.dehydrate() }
}

// The initial auctions: the GH&H to its first bidder at $12, each other railroad at its smallest
// bid to its first bidder, every other seat passing.
export function openedPosition(seats: readonly string[] = SEATS): Position {
    let position = startPosition(seats)
    while (position.state.machineState === MachineState.ShareBidding) {
        const state = new HydratedTexasPacificGameState(structuredClone(position.state))
        const auction = state.shareAuction
        assertExists(auction, 'An initial auction is under way')
        const opening = !state.bidding().hasBid
        position = opening
            ? act(position, {
                  type: ActionType.PlaceBid,
                  amount: auction.railroadId === RailroadId.GHH ? 12 : smallestBid(state)
              })
            : act(position, { type: ActionType.PassBid })
    }
    return position
}

// A finished game: from the opened position, with only seven Ranch markers left and Stock's marker
// in End, the turn player takes the Ranch Decision with no ranch, its marker joining Stock's:
// General Dividends, then the end. Each seat's cash is set before so that it ends at the cash
// given, by its seat id; `change` edits the position before the last turn.
export function finishedPosition(
    cash: Record<string, number>,
    change: (state: HydratedTexasPacificGameState) => void = () => {},
    seats: readonly string[] = SEATS
): Position {
    const opened = openedPosition(seats)
    const before = (start: Record<string, number>) =>
        edited(opened, (state) => {
            state.ranchesOnMap = state.ranchesOnMap.slice(0, 7)
            state.railroad(RailroadId.TP).track = [DALLAS]
            state.decisions[Decision.Stock] = 3
            state.decisions[Decision.Ranch] = 3
            for (const player of state.players) player.cash = start[player.playerId] ?? 0
            change(state)
        })
    const trial = act(before(cash), { type: ActionType.ChooseRanch })
    const start = Object.fromEntries(
        trial.state.players.map((player) => [
            player.playerId,
            2 * (cash[player.playerId] ?? 0) - player.cash
        ])
    )
    const finished = act(before(start), { type: ActionType.ChooseRanch })
    expect(finished.state.result).toBeDefined()
    return finished
}

// The platform ends the game on the players' call: their ballot, recorded as a system action.
export function calledPosition(position: Position, ballot: CallBallot): Position {
    const call = createCallGameAction({
        gameId: position.state.gameId,
        ballot,
        players: position.game.players
    })
    const result = engine.executeAction({
        action: { ...call, id: `a-${position.state.actionCount}` },
        state: position.state,
        game: position.game
    })
    return {
        ...position,
        state: result.updatedState,
        actions: [...position.actions, ...result.processedActions]
    }
}

// Opens the position in the harness from a scenario file, as the seat on the clock.
export async function openPosition(page: Page, position: Position, name = 'Position') {
    const scenario = createGameFork({
        game: position.game,
        state: position.state,
        actions: position.actions,
        actionIndex: position.actions.length - 1,
        runtime: TexasPacificRuntime,
        name
    })
    await exposeSession(page)
    await page.goto('/', { waitUntil: 'networkidle' })
    await page.getByLabel('Scenario file').setInputFiles({
        name: 'position.json',
        mimeType: 'application/json',
        buffer: Buffer.from(scenarioJson(scenario))
    })
    await expect(table(page)).toBeVisible({ timeout: 30_000 })
    await settle(page)
}
