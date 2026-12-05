import { describe, expect, it } from 'vitest'
import { ActionSource, type GameAction } from '@tabletop/common'
import { ActionSpace, ActionType, type ChooseAction } from '@tabletop/balkan-railways'
import { storyTable } from '$lib/testing/storyGame.js'
import { SEATS, seatId } from '$lib/testing/sessionHarness.js'
import {
    historyRounds,
    historyTurns,
    lineHolding,
    lineText,
    roundOf,
    type HistoryRound
} from './history.js'

const name = (playerId: string) => SEATS.find((seat) => seatId(seat) === playerId) ?? playerId

const story = storyTable()

function texts(rounds: HistoryRound[]) {
    return rounds.map((round) => ({
        round: round.round,
        turns: round.turns.map((turn) =>
            turn.lines.map((line) => `${line.kind}: ${lineText(line)}`)
        )
    }))
}

describe('the history', () => {
    it('holds a claim, a removal, a void card and the end, so every kind of line is drawn', () => {
        const types = new Set(story.actions.map((action) => action.type))
        expect([...types].toSorted()).toEqual(Object.values(ActionType).toSorted())
        expect(story.state.orientExpress?.playerId).toBe('dana')
        expect(story.state.out).toEqual(['imre'])
        expect(story.state.result).toBeDefined()
    })

    it('puts every action of the game in exactly one line', () => {
        const ids = historyRounds(story.actions, name).flatMap((round) =>
            round.turns.flatMap((turn) => turn.lines.flatMap((line) => line.actionIds))
        )
        expect(ids.toSorted()).toEqual(story.actions.map((action) => action.id).toSorted())
        expect(new Set(ids).size).toBe(ids.length)
    })

    it('reads each turn in the history’s words, rounds and turns newest first', () => {
        const rounds = texts(historyRounds(story.actions, name))
        expect(rounds.map((round) => round.round)).toEqual([2, 1])
        const [second, first] = rounds
        expect(second.turns[0]).toEqual(['end: Game over · Dana wins'])
        expect(second.turns[1][0]).toBe('action: Dana · Merge · nothing')
        expect(first.turns.map((lines) => lines[0])).toEqual([
            'action: Imre · Purchase · nothing',
            'action: Tovah · Start · 2 cubes $9 · Trieste, Rijeka',
            'action: Ann · Start · 2 cubes $7 · Rijeka, Selce',
            'action: Rhys · Purchase · Rijeka $3',
            expect.stringMatching(/^action: Dana · Expand · 1 cube \$\d+ · /)
        ])
        const [imre, tovah, ann, rhys, dana] = first.turns
        expect(imre).toContain('turn-end: Imre is out')
        expect(tovah).toContain('card: Rijeka $3 · void')
        expect(ann.find((line) => line.startsWith('income:'))).toMatch(/^income: Income \$\d+/)
        expect(rhys.find((line) => line.startsWith('income:'))).toMatch(/ · paid off a loan$/)
        expect(dana[1]).toMatch(/^route: Orient Express: Dana → Rhys · Dana \+\$5, Rhys \+\$5/)
    })

    it('numbers rounds from each action’s own record, never by counting the actions', () => {
        const chosen = (id: string, playerId: string, round: number): ChooseAction => ({
            id,
            gameId: 'g',
            source: ActionSource.User,
            type: ActionType.ChooseAction,
            playerId,
            space: ActionSpace.Purchase,
            index: Number(id.slice(1)),
            metadata: { round }
        })
        // Loaded from the middle of a game: the first action shown is from round 6.
        const actions: GameAction[] = [chosen('a0', 'dana', 6), chosen('a1', 'rhys', 7)]
        expect(historyTurns(actions, name).map((turn) => [turn.playerId, turn.round])).toEqual([
            ['dana', 6],
            ['rhys', 7]
        ])
        expect(roundOf(actions[0])).toBe(6)
    })

    it('finds the line that holds an action, for History View', () => {
        const turns = historyTurns(story.actions, name)
        const purchase = story.actions.find((action) => action.type === ActionType.PurchaseInterest)
        expect(purchase).toBeDefined()
        const line = lineHolding(turns, purchase?.id ?? '')
        expect(line && lineText(line)).toBe('Rhys · Purchase · Rijeka $3')
    })
})
