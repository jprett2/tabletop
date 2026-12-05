import {
    assert,
    GameResult,
    latestPlayerUndoTarget,
    validateGameResult,
    type GameAction
} from '@tabletop/common'
import { describe, expect, it, vi } from 'vitest'
import { RAILROAD_IDS, type RailroadId } from '../data/railroads.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type { Track } from '../model/gameState.js'
import { scoreOf } from '../rules/scoring.js'
import { emptyBoxCount } from '../rules/supply.js'
import { FIXTURE_MARSEILLE_HEX, FIXTURE_SUBURB_HEXES } from '../testing/fixtureMap.js'
import {
    buildState,
    offeredTo,
    runAction,
    runActions,
    seatView,
    spectatorView,
    type StateRecipe
} from '../testing/fixtures.js'
import { isEndGame, type EndGame } from './endGame.js'

vi.mock('../data/boardMaps.js', () => import('../testing/fixtureBoardMaps.js'))

// Each railroad in its suburb, as setup leaves it; yellow's suburb (2-6) lies next to Marseille.
const SUBURB_STARTS: Track = Object.fromEntries(
    FIXTURE_SUBURB_HEXES.map((hexId, index) => [hexId, [RAILROAD_IDS[index]]])
)
const NEXT_TO_MARSEILLE: RailroadId = 'railroad.yellow'

// Four boxes empty and black's last share in its box: the next buy of black empties a fifth.
const FOUR_EMPTY = {
    'railroad.blue': 0,
    'railroad.green': 0,
    'railroad.yellow': 0,
    'railroad.purple': 0,
    'railroad.black': 1
}

function table(recipe: StateRecipe = {}) {
    return buildState({
        track: SUBURB_STARTS,
        shares: {
            dana: { 'railroad.red': 2 },
            rhys: { 'railroad.green': 3 },
            ann: { 'railroad.yellow': 2 },
            tovah: { 'railroad.green': 2, 'railroad.yellow': 2 }
        },
        ...recipe
    })
}

const chooseBuild = (railroadId: RailroadId) => ({
    type: ActionType.ChooseBuild,
    playerId: 'dana',
    railroadId
})
const buildTrack = (hexId: string) => ({ type: ActionType.BuildTrack, playerId: 'dana', hexId })
const endBuild = { type: ActionType.EndBuild, playerId: 'dana' }
const sell = (railroadId: RailroadId) => ({
    type: ActionType.SellShare,
    playerId: 'dana',
    railroadId
})
const buy = (railroadId: RailroadId, count: 1 | 2) => ({
    type: ActionType.BuyShares,
    playerId: 'dana',
    railroadId,
    count
})

function typesOf(processed: readonly { type: string }[]): string[] {
    return processed.map((action) => action.type)
}

// The end of the game that closes a cascade.
function endGameOf(processed: readonly GameAction[]): EndGame {
    const last = processed.at(-1)
    assert(isEndGame(last), 'The cascade ends the game')
    return last
}

describe('the end check, after every turn (End of the Game, France)', () => {
    it('ends the game once the turn ends with Marseille holding a cube, not when the track enters it (rules-interpretations: Marseille)', () => {
        const [, entered, onward, ended] = runActions(table(), [
            chooseBuild(NEXT_TO_MARSEILLE),
            buildTrack(FIXTURE_MARSEILLE_HEX),
            buildTrack('hex.fr.1-7'),
            endBuild
        ])
        expect(entered.after.track[FIXTURE_MARSEILLE_HEX]).toEqual([NEXT_TO_MARSEILLE])
        expect(entered.after.machineState).toBe(MachineState.Building)
        expect(entered.after.result).toBeUndefined()
        expect(typesOf(onward.processed)).toEqual([ActionType.BuildTrack])

        expect(typesOf(ended.processed)).toEqual([ActionType.EndBuild, ActionType.EndGame])
        expect(ended.after.machineState).toBe(MachineState.EndOfGame)
        expect(ended.after.result).toBe(GameResult.Win)
        expect(endGameOf(ended.processed).metadata).toMatchObject({ triggers: ['marseille'] })
    })

    it('ends the game after a build into Marseille that finishes by itself', () => {
        const state = table({ boxes: { [NEXT_TO_MARSEILLE]: 1 } })
        const [, entered] = runActions(state, [
            chooseBuild(NEXT_TO_MARSEILLE),
            buildTrack(FIXTURE_MARSEILLE_HEX)
        ])
        expect(typesOf(entered.processed)).toEqual([
            ActionType.BuildTrack,
            ActionType.FinishBuild,
            ActionType.EndGame
        ])
        expect(entered.after.machineState).toBe(MachineState.EndOfGame)
    })

    it('ends the game once a buy leaves five boxes empty, and not at the sale (rules-interpretations: Five empty boxes)', () => {
        const state = table({ boxes: FOUR_EMPTY })
        const [sold, bought] = runActions(state, [sell('railroad.red'), buy('railroad.black', 1)])
        expect(sold.after.machineState).toBe(MachineState.Buying)
        expect(sold.after.result).toBeUndefined()

        expect(emptyBoxCount(bought.after)).toBe(5)
        expect(typesOf(bought.processed)).toEqual([ActionType.BuyShares, ActionType.EndGame])
        expect(bought.after.machineState).toBe(MachineState.EndOfGame)
        expect(endGameOf(bought.processed).metadata).toMatchObject({ triggers: ['empty-boxes'] })
    })

    it('ends the game once a build empties the fifth box', () => {
        const state = table({ boxes: { ...FOUR_EMPTY, 'railroad.red': 1 } })
        const [, built] = runActions(state, [chooseBuild('railroad.red'), buildTrack('hex.fr.3-1')])
        expect(emptyBoxCount(built.after)).toBe(5)
        expect(typesOf(built.processed)).toEqual([
            ActionType.BuildTrack,
            ActionType.FinishBuild,
            ActionType.EndGame
        ])
    })

    it('counts the boxes when the turn completes: a box the sale refills does not count, though the buy empties another', () => {
        const state = table({
            shares: { dana: { 'railroad.blue': 2 } },
            boxes: { ...FOUR_EMPTY, 'railroad.black': 2 }
        })
        expect(emptyBoxCount(state)).toBe(4)
        const [, bought] = runActions(state, [sell('railroad.blue'), buy('railroad.black', 2)])
        expect(bought.after.boxes['railroad.black']).toBe(0)
        expect(bought.after.boxes['railroad.blue']).toBe(1)
        expect(emptyBoxCount(bought.after)).toBe(4)
        expect(typesOf(bought.processed)).toEqual([ActionType.BuyShares])
        expect(bought.after.machineState).toBe(MachineState.ChoosingAction)
        expect(bought.after.activePlayerIds).toEqual(['rhys'])
    })

    it('goes on to the next seat with four boxes empty and Marseille open', () => {
        const state = table({ boxes: { ...FOUR_EMPTY, 'railroad.black': 3 } })
        const [, bought] = runActions(state, [sell('railroad.red'), buy('railroad.black', 2)])
        expect(emptyBoxCount(bought.after)).toBe(4)
        expect(bought.after.result).toBeUndefined()
        expect(bought.after.activePlayerIds).toEqual(['rhys'])
    })
})

// Ends the game with Dana's sale of red and buy of black's last share, the fifth empty box.
function endedWith(recipe: StateRecipe) {
    const state = table({ boxes: FOUR_EMPTY, ...recipe })
    const [, bought] = runActions(state, [sell('railroad.red'), buy('railroad.black', 1)])
    return { after: bought.after, endGame: endGameOf(bought.processed), history: bought.processed }
}

describe('scoring at the end (End of the Game, Stock Limit)', () => {
    it('scores every seat, a score below zero included, and names one winner (rules-interpretations: Scoring)', () => {
        const { after, endGame } = endedWith({
            shares: {
                dana: { 'railroad.red': 16 },
                rhys: { 'railroad.green': 3 },
                ann: { 'railroad.yellow': 2 },
                tovah: { 'railroad.green': 1 }
            },
            points: { 'railroad.green': 4, 'railroad.yellow': 2 }
        })
        // Dana sold one red and bought one black: 16 shares, one over the limit of 15, all at 0.
        expect(scoreOf(after, 'dana')).toBe(-20)
        expect(endGame.metadata).toMatchObject({
            scores: [
                { playerId: 'dana', score: -20, overLimit: 1 },
                { playerId: 'rhys', score: 12, overLimit: 0 },
                { playerId: 'ann', score: 4, overLimit: 0 },
                { playerId: 'tovah', score: 4, overLimit: 0 }
            ],
            winningPlayerIds: ['rhys']
        })
        expect(after.winningPlayerIds).toEqual(['rhys'])
        expect(after.result).toBe(GameResult.Win)
        expect(() => validateGameResult(after)).not.toThrow()
    })

    it.each([
        { tied: ['rhys', 'tovah'], winner: 'tovah' },
        { tied: ['dana', 'ann'], winner: 'ann' }
    ])(
        'gives a tie between $tied to $winner, the seat latest after the Locomotive (rules-interpretations: Ties)',
        ({ tied, winner }) => {
            const shares = Object.fromEntries(
                ['dana', 'rhys', 'ann', 'tovah'].map((playerId) => [
                    playerId,
                    tied.includes(playerId)
                        ? { 'railroad.red': 1, 'railroad.green': 3 }
                        : { 'railroad.red': 1, 'railroad.green': 1 }
                ])
            )
            // Dana's sale of red and buy of black leave her total as it was; red and black score 0.
            const { after } = endedWith({ shares, points: { 'railroad.green': 5 } })
            for (const playerId of tied) {
                expect(scoreOf(after, playerId)).toBe(15)
            }
            expect(after.winningPlayerIds).toEqual([winner])
            expect(after.result).toBe(GameResult.Win)
        }
    )

    it('shows every seat’s holdings to every seat and spectator once the game is over', () => {
        const { after } = endedWith({})
        for (const view of [seatView(after, 'rhys'), spectatorView(after)]) {
            expect(view.players.map((player) => player.shares)).toEqual(
                after.players.map((player) => player.shares)
            )
        }
    })

    it('offers no seat anything once the game is over', () => {
        const { after } = endedWith({})
        expect(after.activePlayerIds).toEqual([])
        for (const playerId of after.turnManager.turnOrder) {
            expect(offeredTo(after, playerId)).toEqual([])
        }
    })

    it('reveals information at the end, so no undo takes the game back past it', () => {
        const { endGame, history } = endedWith({})
        expect(endGame.revealsInfo).toBe(true)
        expect(latestPlayerUndoTarget(history, 'dana')).toBeUndefined()
    })

    it('refuses the end of the game before an end condition holds', () => {
        const state = table()
        expect(() =>
            runAction(state, { type: ActionType.EndGame, playerId: 'dana', revealsInfo: true })
        ).toThrow()
    })
})
