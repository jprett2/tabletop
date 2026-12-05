import { mkdirSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ActionSource, createGameFork, scenarioJson, type GameAction } from '@tabletop/common'
import {
    ActionSpace,
    BALKAN_MAP,
    BalkanRailwaysRuntime,
    HydratedBalkanRailwaysGameState,
    MachineState,
    isBuildTrack,
    isChooseOrientExpressRoute,
    isEndTurn,
    railwaysOf,
    type BalkanRailwaysGameState
} from '@tabletop/balkan-railways'
import { RandomTable, seatIds } from '@tabletop/balkan-railways/testing'

// Writes the harness's scenarios from seeded games of the logic package's test-only table, every
// move played through the engine, so a new board or card list writes them again rather than
// breaking them. The unit tests leave it out; write them again, after a change to the state, an
// action or the board, with `pnpm exec vitest run --config vitest.scenarios.config.ts`. The
// Playwright specs open them by name, and model/scenarioFiles.spec.ts replays each through the
// engine. The table is never a seat: it only plays the games these positions come from.

// Through a variable, so Vite does not take the URL for an asset import.
const here = import.meta.url
const folder = new URL('../../scenarios/', here)

type Played = { game: RandomTable['game']; state: BalkanRailwaysGameState; actions: GameAction[] }

const SEEDS = Array.from({ length: 40 }, (_, index) => index + 1)

function hydrated(state: BalkanRailwaysGameState) {
    return new HydratedBalkanRailwaysGameState(structuredClone(state))
}

function lastSent(actions: readonly GameAction[]) {
    return actions.findLast((action) => action.source === ActionSource.User)
}

function snapshot(table: RandomTable): Played {
    return { game: table.game, state: table.state, actions: [...table.processed] }
}

// The first position of the seeded games of this many seats that meets the test, checked after
// each player action and what it set off.
function tableWhere(
    test: (played: Played) => boolean,
    count = 4,
    seeds = SEEDS,
    aiming?: number
): Played {
    for (const seed of seeds) {
        const table = new RandomTable(seatIds(count), seed, aiming)
        if (test(snapshot(table))) {
            return snapshot(table)
        }
        while (table.state.result === undefined) {
            table.playOne()
            const played = snapshot(table)
            if (test(played)) {
                return played
            }
        }
    }
    throw new Error('No seeded game reached the position')
}

function save(slug: string, played: Played) {
    const title = slug.charAt(0).toUpperCase() + slug.slice(1).replaceAll('-', ' ')
    const scenario = createGameFork({
        game: played.game,
        state: played.state,
        actions: played.actions,
        actionIndex: played.actions.length - 1,
        runtime: BalkanRailwaysRuntime,
        name: title
    })
    writeFileSync(new URL(`${slug}.json`, folder), scenarioJson(scenario))
}

const acting = (state: BalkanRailwaysGameState) => state.activePlayerIds[0]
const choosing = (state: BalkanRailwaysGameState) =>
    state.machineState === MachineState.ChoosingAction
const roundOf = (state: BalkanRailwaysGameState) => hydrated(state).currentRoundNumber()

// A player is building after choosing the action.
function buildingWith(action: ActionSpace) {
    return ({ state }: Played) => {
        const playerId = acting(state)
        return (
            state.machineState === MachineState.Building &&
            playerId !== undefined &&
            hydrated(state).getPlayerState(playerId).lastAction === action
        )
    }
}

describe('the harness scenarios', () => {
    it('writes a scenario for each position the table must show', { timeout: 900_000 }, () => {
        mkdirSync(folder, { recursive: true })

        // The first turn: four seats, the first to choose an action.
        save(
            'first-turn',
            tableWhere(() => true)
        )

        // A Start under way, a few rounds in, its rings on the map.
        save(
            'start-under-way',
            tableWhere(
                (played) => buildingWith(ActionSpace.Start)(played) && roundOf(played.state) >= 4
            )
        )

        // A city two players share, a seat choosing an action.
        save(
            'shared-city',
            tableWhere(
                ({ state }) =>
                    choosing(state) &&
                    BALKAN_MAP.hexes.some(
                        (hex) =>
                            BALKAN_MAP.isUrban(hex.id) &&
                            hex.kind !== 'trieste' &&
                            new Set(
                                state.track
                                    .filter((cube) => cube.hexId === hex.id)
                                    .map((cube) => cube.playerId)
                            ).size >= 2
                    )
            )
        )

        // A Merge chosen by a player with two railways or more.
        save(
            'merge',
            tableWhere((played) => {
                const playerId = acting(played.state)
                return (
                    buildingWith(ActionSpace.Merge)(played) &&
                    playerId !== undefined &&
                    railwaysOf(BALKAN_MAP, played.state.track, playerId).length >= 2
                )
            })
        )

        // A Start built as one cube in an Approach, its builder at the pay-off step.
        save(
            'lone-approach-start',
            tableWhere(({ actions }) => {
                const sent = lastSent(actions)
                return (
                    isBuildTrack(sent) &&
                    sent.hexes.length === 1 &&
                    BALKAN_MAP.kind(sent.hexes[0]) === 'istanbul-approach'
                )
            })
        )

        // The build that first joined Trieste to an Approach: its builder to pick the route.
        const pending = tableWhere(
            ({ state }) => state.machineState === MachineState.ChoosingOrientExpressRoute
        )
        save('orient-express-pick', pending)

        // The route claimed, the next seat to choose an action.
        save(
            'orient-express-claimed',
            tableWhere(
                ({ state, actions }) => choosing(state) && actions.some(isChooseOrientExpressRoute)
            )
        )

        // A player at the most loans and still in the game, a seat choosing an action.
        save(
            'insolvent',
            tableWhere(
                ({ state }) =>
                    choosing(state) &&
                    hydrated(state).players.some(
                        (player) => player.isInsolvent && !state.out.includes(player.playerId)
                    ),
                5,
                SEEDS,
                0
            )
        )

        // The turn after a removal: five seats, the removed player's card greyed.
        save(
            'removal',
            tableWhere(({ state, actions }) => {
                const last = actions.findLast(isEndTurn)
                return choosing(state) && last?.metadata?.removed === true
            }, 5)
        )

        // A player down to their last supply cube, choosing an action.
        save(
            'last-cube',
            tableWhere(({ state }) => {
                const playerId = acting(state)
                return (
                    choosing(state) &&
                    playerId !== undefined &&
                    hydrated(state).supplyOf(playerId) === 1
                )
            })
        )

        // Finished games: four seats all still in, and five seats with a removed player scored.
        save(
            'game-end',
            tableWhere(({ state }) => state.result !== undefined && state.out.length === 0)
        )
        save(
            'game-end-five-seats-removal',
            tableWhere(({ state }) => state.result !== undefined && state.out.length > 0, 5)
        )
        expect(true).toBe(true)
    })
})
