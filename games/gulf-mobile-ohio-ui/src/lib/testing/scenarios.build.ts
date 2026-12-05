import { mkdirSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { GameEngine, createGameFork, scenarioJson, type GameAction } from '@tabletop/common'
import {
    ActionType,
    GulfMobileOhioRuntime,
    MachineState,
    coloursOnTheMap,
    isCancelCharter,
    isEndGame,
    isPayDividends,
    leadingColours,
    type BuildKind,
    type EndCause
} from '@tabletop/gulf-mobile-ohio'
import { tableWhere } from './scriptedPlay.js'
import {
    actAll,
    hydrated,
    onTheClock,
    startTable,
    useLargeBoard,
    type PlayedTable
} from './sessionHarness.js'

// Writes the harness's scenarios, after Colorado Midland's: games of scripted seats on the large
// test board, every move played through the engine. The unit tests leave it out; write them again,
// after a change to the state or an action, with
// `pnpm exec vitest run --config vitest.scenarios.config.ts`. The harness plays the Southern US on
// the large test board, so it opens them as they were played.
// Through a variable, so Vite does not take the URL for an asset import.
const here = import.meta.url
const folder = new URL('../../scenarios/', here)
const engine = new GameEngine(GulfMobileOhioRuntime)

useLargeBoard()

function save(slug: string, table: PlayedTable) {
    const title = slug.charAt(0).toUpperCase() + slug.slice(1).replaceAll('-', ' ')
    const scenario = createGameFork({
        game: table.game,
        state: table.state,
        actions: table.actions,
        actionIndex: table.actions.length - 1,
        runtime: GulfMobileOhioRuntime,
        name: title
    })
    writeFileSync(new URL(`${slug}.json`, folder), scenarioJson(scenario))
}

function offered(table: PlayedTable): string[] {
    return engine.getValidActionTypesForPlayer(table.game, table.state, onTheClock(table))
}

function inState(table: PlayedTable, machineState: MachineState): boolean {
    return table.state.machineState === machineState
}

function lastAction(table: PlayedTable): GameAction | undefined {
    return table.actions.at(-1)
}

function endedBy(table: PlayedTable, cause: EndCause): boolean {
    const end = table.actions.findLast(isEndGame)
    return inState(table, MachineState.Ended) && end?.metadata?.cause === cause
}

function building(table: PlayedTable, kind: BuildKind): boolean {
    return inState(table, MachineState.Building) && table.state.building?.kind === kind
}

function choosingWithColours(table: PlayedTable): boolean {
    return inState(table, MachineState.ChoosingAction) && coloursOnTheMap(table.state).length >= 2
}

// Each scenario the harness lists, by file name, with how the scripted seats reach it. Together they
// hold every machine state a game rests in (PayingDividends and EndingGame pass within one move) and
// the mock-up's scenes.
const SCENARIOS: Record<string, () => PlayedTable> = {
    // Turn 1: the forced first charter.
    'first-action': () => startTable(),
    // A turn with all four actions on offer.
    'action-choice': () =>
        tableWhere(
            (table) =>
                inState(table, MachineState.ChoosingAction) &&
                [
                    ActionType.CharterRailroad,
                    ActionType.AuctionCommon,
                    ActionType.PresidentialExpansion
                ].every((type) => offered(table).includes(type))
        ),
    // A Charter auction under way: two bids in and a seat out.
    'charter-auction': () =>
        actAll(startTable(), [
            { type: ActionType.CharterRailroad, railroadId: 'south-sc' },
            { type: ActionType.PlaceBid, amount: 9 },
            { type: ActionType.PlaceBid, amount: 10 },
            { type: ActionType.DropOut }
        ]),
    // A Common share auction under way.
    'common-auction': () =>
        tableWhere((table) => {
            const auction = table.state.auction
            return (
                inState(table, MachineState.Bidding) &&
                auction?.share === 'common' &&
                auction.bidding.highBid !== undefined &&
                auction.bidding.participants.some((participant) => participant.passed)
            )
        }),
    // A charter whose colour is tied.
    'colour-choice': () =>
        tableWhere(
            (table) =>
                inState(table, MachineState.ChoosingColour) &&
                leadingColours(hydrated(table)).length > 1
        ),
    // A charter whose home city is the President's choice.
    'home-choice': () => tableWhere((table) => inState(table, MachineState.ChoosingHome)),
    // A charter build under way: cubes placed and rings to choose from.
    'charter-build': () =>
        tableWhere(
            (table) =>
                building(table, 'charter') &&
                (table.state.building?.cubesPlaced ?? 0) >= 2 &&
                offered(table).includes(ActionType.PlaceCube)
        ),
    // A Common share's build with a cube placed and nothing left to place or pay for: Finish
    // build alone.
    'common-build-finish': () =>
        tableWhere(
            (table) =>
                building(table, 'common') &&
                (table.state.building?.cubesPlaced ?? 0) > 0 &&
                offered(table).join() === ActionType.FinishBuild
        ),
    // A presidential build under way, with rings to choose from.
    'presidential-build': () =>
        tableWhere(
            (table) =>
                building(table, 'presidential') && offered(table).includes(ActionType.PlaceCube)
        ),
    // Dividends just paid, the next turn's player choosing an action.
    'dividends-paid': () => tableWhere((table) => isPayDividends(lastAction(table))),
    // A turn under way, for the waiting view: the harness's Non-active view shows it to a seat not
    // on the clock.
    'waiting-view': () => tableWhere(choosingWithColours),
    // A charter cancelled, its President unable to build it.
    'cancelled-charter': () => tableWhere((table) => isCancelCharter(lastAction(table))),
    // A game ended by a completed charter leaving all six colours on the map.
    'six-colours-end': () =>
        tableWhere((table) => endedBy(table, 'six-colours'), { seeds: 400, maxMoves: 1500 }),
    // A game ended by every player passing in a row.
    'all-passed-end': () => tableWhere((table) => endedBy(table, 'all-passed')),
    // Five seats choosing an action.
    'five-seats': () => tableWhere(choosingWithColours, { count: 5 }),
    // Three seats choosing an action.
    'three-seats': () => tableWhere(choosingWithColours, { count: 3 })
}

describe('the harness’s scenarios', () => {
    it('writes each scenario the scripted seats reach', () => {
        mkdirSync(folder, { recursive: true })
        for (const [slug, reach] of Object.entries(SCENARIOS)) {
            const table = reach()
            expect(table.state.gameId).toBe(table.game.id)
            save(slug, table)
        }
    })
})
