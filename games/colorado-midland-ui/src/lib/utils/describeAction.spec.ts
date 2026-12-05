import { describe, expect, it } from 'vitest'
import {
    ActionType,
    claimName,
    districtsHeld,
    isChooseFirstRailroad,
    isShutDownMine
} from '@tabletop/colorado-midland'
import type { GameAction } from '@tabletop/common'
import { act, hydrated, setUpTable, startTable } from '$lib/testing/sessionHarness.js'
import { playScripted } from '$lib/testing/scriptedPlay.js'
import { describeAction } from './describeAction.js'
import { districtName } from './style.js'

function nameOf(playerId: string): string {
    return playerId.charAt(0).toUpperCase() + playerId.slice(1)
}

// A description says what happened; none gives a reason, a rule or a sum.
const REASONS =
    /\bbecause\b|\bso that\b|\bin order\b|\bmay\b|\bcan\b|\bmust\b|\brules?\b|\ballowed\b|=|÷/i

// Whole games of scripted seats at three, four and five seats, from two streams each.
const games = [3, 4, 5].flatMap((count) =>
    [1, 2].map((stream) => playScripted(startTable(count), stream))
)

describe('action descriptions', () => {
    it('describes every action of whole games, of every kind, with what happened and never why', () => {
        const actions = games.flatMap((game) => game.actions)
        const kinds = new Set(actions.map((action) => action.type))
        for (const kind of Object.values(ActionType)) {
            expect(kinds, kind).toContain(kind)
        }
        for (const action of actions) {
            const text = describeAction(action, nameOf)
            expect(text, action.type).not.toBe('')
            expect(text, text).not.toMatch(REASONS)
        }
    }, 120_000)

    it('names the first railroad and the city it starts in', () => {
        const table = act(startTable(), {
            type: ActionType.ChooseFirstRailroad,
            railroadId: 'railroad.blue'
        })
        const action = table.actions.find((one) => isChooseFirstRailroad(one))
        expect(action && describeAction(action, nameOf)).toBe('Dana started Blue in Denver')
    })

    it('names a mine shut down by its card and position, and its replacement', () => {
        const table = setUpTable()
        const state = hydrated(table)
        const mine = state.mineTrack[0]
        if (!mine) throw Error('The Mine Track is full')
        const [replacement] = districtsHeld(state.getPlayerState('dana').holdings)
        if (!replacement) throw Error('Dana holds claims')
        const shut = act(table, {
            type: ActionType.ShutDownMine,
            mineId: mine.mineId,
            replacementDistrictId: replacement
        })
        const action: GameAction | undefined = shut.actions.findLast((one) => isShutDownMine(one))
        if (!action || !isShutDownMine(action) || !action.metadata) throw Error('No shut-down')
        const { metadata } = action
        const placedAt = metadata.replacementPosition
        const placedNumber = metadata.replacementClaimNumber
        if (placedAt === undefined || placedNumber === undefined) throw Error('No replacement')
        expect(describeAction(action, nameOf)).toBe(
            `Dana shut down ${districtName(mine.districtId)} (${claimName(mine.districtId, mine.claimNumber)}) at 1` +
                ` · placed ${districtName(replacement)} (${claimName(replacement, placedNumber)}) at ${placedAt + 1}`
        )
    })
})
