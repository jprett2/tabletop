import { describe, expect, it } from 'vitest'
import { ActionSource, type GameAction } from '@tabletop/common'
import { ActionSpace, ActionType, type ChooseAction } from '@tabletop/iberian-railways'
import { storyTable } from '$lib/testing/storyGame.js'
import { SEATS, seatId } from '$lib/testing/sessionHarness.js'
import {
    historyTurnGroups,
    historyTurns,
    lineHolding,
    lineText,
    roundOf,
    type HistoryTurnGroup
} from './history.js'

const name = (playerId: string) => SEATS.find((seat) => seatId(seat) === playerId) ?? playerId

const story = storyTable()

function texts(turns: HistoryTurnGroup[]) {
    return turns.map((turn) => ({
        heading: `${turn.round} ${turn.playerId ?? 'end'}`,
        lines: turn.lines.map((line) => `${line.kind}: ${lineText(line)}`)
    }))
}

describe('the history', () => {
    it('holds a paid card, a lost card, a removal and the end, so every kind of line is drawn', () => {
        const types = new Set(story.actions.map((action) => action.type))
        expect([...types].toSorted()).toEqual(Object.values(ActionType).toSorted())
        expect(story.state.out).toEqual(['imre'])
        expect(story.state.result).toBeDefined()
    })

    it('puts every action of the game in exactly one line', () => {
        const ids = historyTurnGroups(story.actions, name).flatMap((turn) =>
            turn.lines.flatMap((line) => line.actionIds)
        )
        expect(ids.toSorted()).toEqual(story.actions.map((action) => action.id).toSorted())
        expect(new Set(ids).size).toBe(ids.length)
    })

    it('reads each turn in the history’s words, newest first, each by its turn and seat', () => {
        const turns = texts(historyTurnGroups(story.actions, name))
        expect(turns.map((turn) => turn.heading)).toEqual([
            '2 end',
            '2 dana',
            '1 imre',
            '1 tovah',
            '1 ann',
            '1 rhys',
            '1 dana'
        ])
        const [end, danaLast, imre, tovah, ann, rhys, dana] = turns.map((turn) => turn.lines)
        expect(end).toEqual(['end: Ann wins'])
        expect(danaLast.slice(0, 2)).toEqual([
            'action: Dana chose Merge',
            'action: Dana built nothing'
        ])
        expect(imre).toEqual([
            'action: Imre chose Purchase',
            'action: Imre bought nothing',
            'income: Imre: income $0 · interest $25 · $25 forgiven',
            'out: Imre is out'
        ])
        expect(tovah).toContain("card: Rhys's Valencia card is lost")
        expect(tovah[1]).toBe(
            'action: Tovah built 2 · $8 · 2 loans · reached Valencia, Castellón · income +$5'
        )
        expect(ann).toContain("card: Ann's Porto card paid +$4")
        expect(rhys).toContain('pay-off: Rhys paid off a loan')
        expect(rhys[1]).toBe('action: Rhys bought Valencia · $4')
        expect(dana[0]).toBe('action: Dana chose Start')
        expect(dana[1]).toBe('action: Dana built 2 · $7 · 2 loans · reached Toledo · income +$8')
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
        expect(line && lineText(line)).toBe('Rhys bought Valencia · $4')
    })
})
