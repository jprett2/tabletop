import { expect, type Page } from '@playwright/test'
import {
    ActionSource,
    GameEngine,
    PlayerStatus,
    assertExists,
    createGameFork,
    scenarioJson,
    type Game,
    type GameAction
} from '@tabletop/common'
import {
    ActionType,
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

const SEATS = ['Dana', 'Rhys', 'Ann', 'Tovah'] as const

export function startPosition(): Position {
    const game: Game = {
        ...TexasPacificRuntime.initializer.initializeGame(
            {
                id: 'texas-pacific-scenario',
                typeId: Definition.info.id,
                ownerId: 'owner',
                seed: 11,
                config: {},
                players: SEATS.map((name) => ({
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
export function openedPosition(): Position {
    let position = startPosition()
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
