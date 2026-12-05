import { mkdirSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ActionSource, createGameFork, scenarioJson } from '@tabletop/common'
import {
    ActionType,
    ColoradoMidlandRuntime,
    MachineState,
    coloradoBoard,
    districtsHeld,
    isBuildTrack,
    isEndGame,
    isShutDownMine,
    railroadsIn,
    takeoverOffer,
    type EndTrigger
} from '@tabletop/colorado-midland'
import { act, hydrated, onTheClock, setUpTable, type PlayedTable } from './sessionHarness.js'
import { PLAIN, TOWARD_DISTRICTS, tableWhere, type Policy } from './scriptedPlay.js'

// Writes the harness's scenarios from games of scripted seats, every move played through the
// engine. The unit tests leave it out; write them again, after a change to the state or an
// action, with `pnpm exec vitest run --config vitest.scenarios.config.ts`. The Playwright specs
// open them by name, and model/scenarioFiles.spec.ts replays each through the engine.
// Through a variable, so Vite does not take the URL for an asset import.
const here = import.meta.url
const folder = new URL('../../scenarios/', here)
const board = coloradoBoard()

function save(slug: string, table: PlayedTable) {
    const title = slug.charAt(0).toUpperCase() + slug.slice(1).replaceAll('-', ' ')
    const scenario = createGameFork({
        game: table.game,
        state: table.state,
        actions: table.actions,
        actionIndex: table.actions.length - 1,
        runtime: ColoradoMidlandRuntime,
        name: title
    })
    writeFileSync(new URL(`${slug}.json`, folder), scenarioJson(scenario))
}

// The last action a seat sent, and none of what it set off.
function lastSent(table: PlayedTable) {
    return table.actions.findLast((action) => action.source === ActionSource.User)
}

// Seats that build where the step lets them into a pass.
const INTO_PASSES: Policy = {
    ...PLAIN,
    shutDown: 0,
    start: 0,
    prefer: (placements) =>
        placements.filter((placement) => board.terrain(placement.hexId) === 'pass')
}

// Seats that start railroads and build into cities.
const INTO_CITIES: Policy = {
    ...PLAIN,
    shutDown: 0,
    start: 0.9,
    prefer: (placements) =>
        placements.filter((placement) => board.terrain(placement.hexId) === 'city')
}

const SHUTTING: Policy = { ...PLAIN, shutDown: 0.9 }

// Seats that head for the mines and keep their claims: games that score and run long.
const LONG_GAMES: Policy = { ...TOWARD_DISTRICTS, shutDown: 0, start: 0.2 }

// Round 1's first Build: Dana, the First Player, with five points and every ring offered.
function firstBuild(): PlayedTable {
    return act(setUpTable(), { type: ActionType.Build })
}

// A cube just built into a pass.
function passEntry(): PlayedTable {
    return tableWhere((table) => {
        const sent = lastSent(table)
        return isBuildTrack(sent) && board.terrain(sent.hexId) === 'pass'
    }, INTO_PASSES)
}

// A city with no room left, and a seat choosing an action.
function fullCity(): PlayedTable {
    return tableWhere(
        (table) =>
            table.state.machineState === MachineState.ChoosingAction &&
            board.hexes.some(
                (hex) =>
                    hex.terrain === 'city' &&
                    railroadsIn(table.state.track, hex.id).length === board.capacity(hex.id)
            ),
        INTO_CITIES
    )
}

// A railroad's last cube placed, its placer to answer the takeover.
function takeover(): PlayedTable {
    return tableWhere(
        (table) =>
            table.state.machineState === MachineState.Building &&
            takeoverOffer(table.state) !== undefined,
        { ...TOWARD_DISTRICTS, start: 0 }
    )
}

// A mine just shut down and its replacement placed.
function shutDown(): PlayedTable {
    return tableWhere((table) => {
        const sent = lastSent(table)
        return (
            isShutDownMine(sent) &&
            sent.replacementDistrictId !== undefined &&
            table.state.machineState === MachineState.ChoosingAction
        )
    }, SHUTTING)
}

// Five seats at a round's end: mines scored and closed, one refill placed, the next seat to
// choose among its districts.
function refill(): PlayedTable {
    return tableWhere(
        (table) => {
            const state = table.state
            if (state.machineState !== MachineState.ReplacingMines) return false
            const done = state.replacementOrder.filter((box) => state.mineTrack[box.position])
            const holdings = hydrated(table).getPlayerState(onTheClock(table)).holdings
            return done.length >= 1 && districtsHeld(holdings).length > 1
        },
        LONG_GAMES,
        5
    )
}

// A finished game that this condition ended, alone where the games reach that.
function gameEnd(trigger: EndTrigger): PlayedTable {
    const endedBy = (table: PlayedTable, only: boolean) => {
        const met = table.actions.findLast(isEndGame)?.metadata?.triggersMet ?? []
        return met.includes(trigger) && (!only || met.length === 1)
    }
    try {
        return tableWhere((table) => endedBy(table, true), LONG_GAMES, 3)
    } catch {
        return tableWhere((table) => endedBy(table, false), LONG_GAMES, 3)
    }
}

describe('the harness scenarios', () => {
    it('writes a scenario for each position the table must show', { timeout: 900_000 }, () => {
        mkdirSync(folder, { recursive: true })
        save('first-build', firstBuild())
        save('pass-entry', passEntry())
        save('full-city', fullCity())
        save('takeover', takeover())
        save('shut-down', shutDown())
        save('refill', refill())
        save('game-end-sixty-vp', gameEnd('sixty-vp'))
        save('game-end-empty-holdings', gameEnd('empty-holdings'))
        save('game-end-could-not-spend', gameEnd('could-not-spend'))
        save('game-end-every-district-reached', gameEnd('every-district-reached'))
        expect(true).toBe(true)
    })
})
