import { ActionSource, Visibility } from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import { BoardMap } from '../data/boardMap.js'
import { RAILROAD_IDS } from '../data/railroads.js'
import { HydratedSncfGameState, type SncfProjectedState } from '../model/gameState.js'
import { ActionType } from './actions.js'
import { buildableRailroads } from '../rules/placement.js'
import { overLimitCount, scoreOf } from '../rules/scoring.js'
import { emptyBoxCount, sharesHeld } from '../rules/supply.js'
import { FIXTURE_MAP } from '../testing/fixtureMap.js'
import { buildState, engine, seatView, startedTable } from '../testing/fixtures.js'
import { SncfRuntime } from './runtime.js'

vi.mock('../data/boardMaps.js', () => import('../testing/fixtureBoardMaps.js'))

const board = new BoardMap(FIXTURE_MAP)
const { game } = startedTable(4)

// Each seat holds more than the four-player limit of 15, so the penalty reads every share count.
const state = buildState({
    shares: {
        dana: { 'railroad.red': 16 },
        rhys: { 'railroad.blue': 9, 'railroad.green': 8 },
        ann: { 'railroad.yellow': 16 },
        tovah: { 'railroad.black': 8, 'railroad.purple': 8 }
    },
    track: { 'hex.fr.2-2': ['railroad.red'], 'hex.fr.2-0': ['railroad.red'] },
    points: { 'railroad.red': 1 }
})

// Rule code run on a seat's own view, guarded as the engine guards a seat's own play: reading
// another seat's hidden holdings throws.
function guardedView(playerId: string): HydratedSncfGameState {
    const perspective = { kind: 'player', playerId } as const
    return SncfRuntime.visibility.state.guardForExecution(
        new HydratedSncfGameState(seatView(state, playerId)),
        perspective,
        { config: game.config }
    )
}

// Plays the seat's actions one after another on its own view, as a seat's client plays them: the
// engine guards every read of another seat's holdings.
function playFromOwnView(
    playerId: string,
    fieldsList: readonly ({ type: ActionType } & Record<string, unknown>)[]
): SncfProjectedState {
    const perspective = { kind: 'player', playerId } as const
    let view = seatView(state, playerId)
    for (const fields of fieldsList) {
        view = engine.executeAction({
            game,
            state: view,
            action: {
                id: `a${view.actionCount}`,
                gameId: view.gameId,
                source: ActionSource.User,
                playerId,
                ...fields
            },
            perspective
        }).updatedState
    }
    return view
}

describe('rules read only public counts and a seat’s own holdings (rules-interpretations: Public counts are stored)', () => {
    it('answers every public question from any seat’s guarded view', () => {
        for (const playerId of state.turnManager.turnOrder) {
            const view = guardedView(playerId)
            expect(buildableRailroads(board, view)).toEqual(buildableRailroads(board, state))
            expect(emptyBoxCount(view)).toBe(emptyBoxCount(state))
            for (const railroadId of RAILROAD_IDS) {
                expect(sharesHeld(view, railroadId)).toBe(sharesHeld(state, railroadId))
            }
            for (const other of state.turnManager.turnOrder) {
                expect(overLimitCount(view, other)).toBe(overLimitCount(state, other))
            }
            expect(scoreOf(view, playerId)).toBe(scoreOf(state, playerId))
        }
    })

    it('refuses, in a guarded view, any read of another seat’s holdings', () => {
        const view = guardedView('rhys')
        expect(() => scoreOf(view, 'dana')).toThrow(Visibility.UnavailableProjectedValueError)
        expect(() => view.getPlayerState('dana').sharesOf('railroad.red')).toThrow(
            Visibility.UnavailableProjectedValueError
        )
    })

    it('plays the turn seat’s whole build, and a sale and a buy, from its own guarded view', () => {
        const build = playFromOwnView('dana', [
            { type: ActionType.ChooseBuild, railroadId: 'railroad.red' },
            { type: ActionType.BuildTrack, hexId: 'hex.fr.3-1' },
            { type: ActionType.EndBuild }
        ])
        expect(build.track['hex.fr.3-1']).toEqual(['railroad.red'])
        expect(build.activePlayerIds).toEqual(['rhys'])

        const trade = playFromOwnView('dana', [
            { type: ActionType.SellShare, railroadId: 'railroad.red' },
            { type: ActionType.BuyShares, railroadId: 'railroad.yellow', count: 2 }
        ])
        expect(trade.players[0].shares).toEqual({ 'railroad.red': 15, 'railroad.yellow': 2 })
        expect(trade.activePlayerIds).toEqual(['rhys'])
    })

    it('lists the turn seat’s actions from its own view alone', () => {
        for (const playerId of state.turnManager.turnOrder) {
            const perspective = { kind: 'player', playerId } as const
            expect(
                engine.getValidActionTypesForPlayer(game, seatView(state, playerId), playerId, {
                    perspective
                })
            ).toEqual(engine.getValidActionTypesForPlayer(game, state.dehydrate(), playerId))
        }
    })
})
