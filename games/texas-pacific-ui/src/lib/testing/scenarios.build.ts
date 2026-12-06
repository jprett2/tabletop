import { mkdirSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { assertExists, createGameFork, scenarioJson } from '@tabletop/common'
import {
    ActionType,
    Decision,
    DECISION_STEPS_TO_END,
    HydratedGoWest,
    MachineState,
    RailroadId,
    ShareAuctionKind,
    TexasPacificRuntime,
    Tiebreak,
    availableDecisions,
    buildChoices,
    isPayGeneralDividends,
    minimumBid,
    ranchesTaken,
    sharesHeld,
    standing,
    takeableRanches,
    type HydratedTexasPacificGameState
} from '@tabletop/texas-pacific'
import { tableWhere } from './scenarioPlayer.js'
import { act, hydrated, onTheClock, startTable, type PlayedTable } from './sessionHarness.js'

// Writes the harness's scenarios from games played through the engine: seeded games of the test
// driver for most, and two scripted two-seat games for the ties. The unit tests leave it out;
// write them again, after a change to the state or an action, with
// `pnpm exec vitest run --config vitest.scenarios.config.ts`. model/scenarioFiles.spec.ts checks
// each and replays it; tests/scenarios.spec.ts opens each in the harness.
// Through a variable, so Vite does not take the URL for an asset import.
const here = import.meta.url
const folder = new URL('../../scenarios/', here)

function save(slug: string, table: PlayedTable) {
    const title = slug.charAt(0).toUpperCase() + slug.slice(1).replaceAll('-', ' ')
    const scenario = createGameFork({
        game: table.game,
        state: table.state,
        actions: table.actions,
        actionIndex: table.actions.length - 1,
        runtime: TexasPacificRuntime,
        name: title
    })
    writeFileSync(new URL(`${slug}.json`, folder), scenarioJson(scenario))
}

function choosing(state: HydratedTexasPacificGameState): boolean {
    return state.machineState === MachineState.ChoosingDecision
}

// The GH&H's initial auction with a bid and a pass, waiting on a seat that did not open it.
function initialAuction(): PlayedTable {
    return tableWhere((_table, state) => {
        const auction = state.shareAuction
        if (auction?.kind !== ShareAuctionKind.Initial || auction.railroadId !== RailroadId.GHH) {
            return false
        }
        const seats = auction.bidding.participants
        return (
            seats.some((seat) => seat.passed) &&
            seats.some((seat) => seat.bid !== undefined) &&
            state.bidding().currentBidderId !== auction.bidding.auctioneerId
        )
    })
}

// A Decision to choose in the third round, with every Decision open.
function midGameDecision(): PlayedTable {
    return tableWhere(
        (_table, state) =>
            choosing(state) &&
            state.round() === 3 &&
            availableDecisions(state, state.getPlayerState(state.turnPlayerId()).cash).length === 3
    )
}

// A Track Decision under way: one hex built, more lit.
function trackBuild(): PlayedTable {
    return tableWhere((_table, state) => {
        const decision = state.trackDecision
        return (
            state.machineState === MachineState.BuildingTrack &&
            decision?.built.length === 1 &&
            buildChoices(state, decision.railroadId, 1).length > 1
        )
    })
}

// A Decision to choose with five ranches taken and a sixth takeable: the T&P opens on it.
function ranchFiveTaken(): PlayedTable {
    return tableWhere(
        (_table, state) =>
            choosing(state) &&
            ranchesTaken(state) === 5 &&
            state.decisions[Decision.Ranch] < DECISION_STEPS_TO_END[Decision.Ranch] &&
            takeableRanches(state).length > 0
    )
}

// The T&P's opening auction just opened, nobody yet bid or passed.
function texasPacificOpening(): PlayedTable {
    return tableWhere((_table, state) => {
        const auction = state.shareAuction
        return (
            auction?.kind === ShareAuctionKind.Opening &&
            auction.bidding.participants.every((seat) => seat.bid === undefined && !seat.passed)
        )
    })
}

// A build under way that may Go West.
function goWestOffered(): PlayedTable {
    return tableWhere(
        (_table, state) =>
            state.machineState === MachineState.BuildingTrack &&
            HydratedGoWest.canGoWest(state, state.turnPlayerId())
    )
}

// A Decision to choose with a railroad gone West.
function goneWest(): PlayedTable {
    return tableWhere(
        (_table, state) => choosing(state) && state.railroads.some((railroad) => railroad.wentWest)
    )
}

// General Dividends just paid with three railroads or more paying, the next seat choosing.
function generalDividends(): PlayedTable {
    return tableWhere((table, state) => {
        const paid = table.actions.findLast(isPayGeneralDividends)?.metadata
        return (
            choosing(state) &&
            isPayGeneralDividends(table.actions.at(-1)) &&
            (paid?.rates.length ?? 0) >= 3
        )
    })
}

// A finished game the most cash won.
function gameEnd(): PlayedTable {
    return tableWhere(
        (_table, state) => state.result !== undefined && standing(state).decidedBy === Tiebreak.Cash
    )
}

// What a seat pays over the minimum for its last certificate.
type Extra = Partial<Record<string, number>>

// The certificates each seat buys, in order, after its initial ones.
type Plan = Record<string, RailroadId[]>

// A scripted game of two seats. Each seat buys two initial certificates at their minimum, then
// on its turns buys the certificates of its plan by Stock at the minimum (its last at the minimum
// and the extra given), the other seat passing; every other turn takes Ranch with no ranch, or Track
// with no railroad. Nobody builds or takes a ranch, so the game ends after eight rounds.
function scriptedGame(plan: (first: string, second: string) => Plan, extra: Extra): PlayedTable {
    let table = startTable(2)
    const opener = table.state.shareAuction?.bidding.auctioneerId
    assertExists(opener, 'The first initial auction has an opener')
    const other = table.state.players.find((player) => player.playerId !== opener)?.playerId
    assertExists(other, 'Two seats')
    const initial: Partial<Record<RailroadId, string>> = {
        [RailroadId.GHH]: opener,
        [RailroadId.KATY]: other,
        [RailroadId.MP]: opener,
        [RailroadId.SP]: other
    }
    const wanted = plan(opener, other)
    const bought: Record<string, number> = { [opener]: 0, [other]: 0 }
    while (table.state.result === undefined) {
        const state = hydrated(table)
        const playerId = onTheClock(table)
        if (state.machineState === MachineState.ShareBidding) {
            const auction = state.shareAuction
            assertExists(auction, 'An auction is under way')
            const buyer = initial[auction.railroadId]
            const opening = auction.kind === ShareAuctionKind.Initial && !state.bidding().hasBid
            table =
                opening && buyer === playerId
                    ? act(table, { type: ActionType.PlaceBid, amount: smallest(state) })
                    : act(table, { type: ActionType.PassBid })
            continue
        }
        const next = wanted[playerId]?.[bought[playerId] ?? 0]
        const cash = state.getPlayerState(playerId).cash
        const open = availableDecisions(state, cash)
        if (next !== undefined && open.includes(Decision.Stock)) {
            const isLast = (bought[playerId] ?? 0) === (wanted[playerId]?.length ?? 0) - 1
            const minimum = minimumBid(state, next)
            const amount = minimum + (isLast ? (extra[playerId] ?? 0) : 0)
            bought[playerId] = (bought[playerId] ?? 0) + 1
            table = act(table, { type: ActionType.ChooseStock, railroadId: next, amount })
            continue
        }
        table = open.includes(Decision.Ranch)
            ? act(table, { type: ActionType.ChooseRanch })
            : act(table, { type: ActionType.ChooseTrack })
    }
    return table
}

function smallest(state: HydratedTexasPacificGameState): number {
    const auction = state.shareAuction
    assertExists(auction, 'An auction is under way')
    return minimumBid(state, auction.railroadId)
}

function certificates(state: HydratedTexasPacificGameState, playerId: string): number {
    return state.railroads.reduce((sum, railroad) => sum + sharesHeld(railroad, playerId), 0)
}

// Plays the scripted game, then again with the richer seat paying the difference more for its
// last certificate, which changes no dividend, so that both end with the same cash.
function tiedGame(plan: (first: string, second: string) => Plan): PlayedTable {
    const trial = hydrated(scriptedGame(plan, {}))
    const [first, second] = trial.players
    assertExists(first, 'Two seats')
    assertExists(second, 'Two seats')
    const gap = first.cash - second.cash
    const richer = gap > 0 ? first.playerId : second.playerId
    return scriptedGame(plan, gap === 0 ? {} : { [richer]: Math.abs(gap) })
}

// Two seats tied on cash, certificates and ranches: a shared win.
function sharedWin(): PlayedTable {
    const table = tiedGame((first, second) => ({
        [first]: [RailroadId.KATY, RailroadId.SP],
        [second]: [RailroadId.GHH, RailroadId.MP]
    }))
    const state = hydrated(table)
    expect(standing(state).decidedBy).toBe(Tiebreak.Shared)
    return table
}

// Two seats tied on cash, the one with fewer certificates winning.
function tiebreak(): PlayedTable {
    const table = tiedGame((first, second) => ({
        [first]: [RailroadId.KATY, RailroadId.SP],
        [second]: [RailroadId.GHH, RailroadId.MP, RailroadId.KATY]
    }))
    const state = hydrated(table)
    expect(standing(state).decidedBy).toBe(Tiebreak.FewestCertificates)
    const [first, second] = state.players
    expect(certificates(state, first?.playerId ?? '')).not.toBe(
        certificates(state, second?.playerId ?? '')
    )
    return table
}

describe('the harness scenarios', () => {
    it('writes a scenario for each position the table must show', { timeout: 900_000 }, () => {
        mkdirSync(folder, { recursive: true })
        save('initial-auction', initialAuction())
        save('mid-game-decision', midGameDecision())
        save('track-build', trackBuild())
        save('ranch-five-taken', ranchFiveTaken())
        save('texas-pacific-opening', texasPacificOpening())
        save('go-west-offered', goWestOffered())
        save('gone-west', goneWest())
        save('general-dividends', generalDividends())
        save('game-end', gameEnd())
        save('game-end-tiebreak', tiebreak())
        save('shared-win', sharedWin())
        expect(true).toBe(true)
    })
})
