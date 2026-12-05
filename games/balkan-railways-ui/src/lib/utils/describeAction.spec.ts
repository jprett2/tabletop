import { describe, expect, it } from 'vitest'
import { ActionSource, type GameAction } from '@tabletop/common'
import {
    ActionSpace,
    ActionType,
    type BuildNothing,
    type BuildTrack,
    type BuyNothing,
    type ChooseAction,
    type ChooseOrientExpressRoute,
    type CollectIncome,
    type EndGame,
    type EndTurn,
    type KeepLoans,
    type PayInterest,
    type PayOffLoan,
    type PurchaseInterest
} from '@tabletop/balkan-railways'
import { cardsTurned, describeAction } from './describeAction.js'

const NAMES: Record<string, string> = {
    dana: 'Dana',
    rhys: 'Rhys',
    ann: 'Ann',
    tovah: 'Tovah',
    imre: 'Imre'
}
const name = (playerId: string) => NAMES[playerId] ?? playerId

const base = { id: 'a', gameId: 'g', source: ActionSource.User }
const system = { ...base, source: ActionSource.System }

const choose: ChooseAction = {
    ...base,
    type: ActionType.ChooseAction,
    playerId: 'dana',
    space: ActionSpace.Start,
    metadata: { round: 7 }
}
const build: BuildTrack = {
    ...base,
    type: ActionType.BuildTrack,
    playerId: 'dana',
    hexes: ['hex.3-1', 'hex.3-3'],
    metadata: {
        round: 7,
        action: ActionSpace.Start,
        price: 7,
        loansTaken: 1,
        income: { hexes: [], mergeBonus: 0, cards: [{ cardId: 'card.ljubljana', amount: 4 }] },
        incomeGained: 11,
        incomeMarkersTaken: 0,
        cardsVoided: ['card.rijeka'],
        joinsOrientExpress: false
    }
}
const buildNothing: BuildNothing = {
    ...base,
    type: ActionType.BuildNothing,
    playerId: 'rhys',
    metadata: { round: 7 }
}
const purchase: PurchaseInterest = {
    ...base,
    type: ActionType.PurchaseInterest,
    playerId: 'ann',
    cardId: 'card.craiova',
    metadata: {
        round: 7,
        price: 3,
        loansTaken: 0,
        redeemed: false,
        incomeGained: 0,
        incomeMarkersTaken: 0
    }
}
const buyNothing: BuyNothing = {
    ...base,
    type: ActionType.BuyNothing,
    playerId: 'ann',
    metadata: { round: 7 }
}
const route: ChooseOrientExpressRoute = {
    ...base,
    type: ActionType.ChooseOrientExpressRoute,
    playerId: 'rhys',
    route: [
        { playerId: 'dana', hexId: 'hex.3-1' },
        { playerId: 'rhys', hexId: 'hex.4-14' },
        { playerId: 'ann', hexId: 'hex.7-19' },
        { playerId: 'rhys', hexId: 'hex.9-25' },
        { playerId: 'tovah', hexId: 'hex.12-40' }
    ],
    metadata: {
        round: 7,
        gains: [
            { playerId: 'dana', railways: 1, incomeGained: 5, incomeMarkersTaken: 0 },
            { playerId: 'rhys', railways: 2, incomeGained: 10, incomeMarkersTaken: 0 },
            { playerId: 'ann', railways: 1, incomeGained: 5, incomeMarkersTaken: 0 },
            { playerId: 'tovah', railways: 1, incomeGained: 5, incomeMarkersTaken: 0 }
        ],
        loanForgiven: true
    }
}
const income: CollectIncome = {
    ...system,
    type: ActionType.CollectIncome,
    playerId: 'tovah',
    metadata: { round: 7, amount: 32 }
}
const interest: PayInterest = {
    ...system,
    type: ActionType.PayInterest,
    playerId: 'tovah',
    metadata: { round: 7, interest: 3, loansTaken: 2, paid: 3, unpaid: 0 }
}
const payOff: PayOffLoan = {
    ...base,
    type: ActionType.PayOffLoan,
    playerId: 'tovah',
    metadata: { round: 7 }
}
const keep: KeepLoans = {
    ...base,
    type: ActionType.KeepLoans,
    playerId: 'tovah',
    metadata: { round: 7 }
}
const endTurn: EndTurn = {
    ...system,
    type: ActionType.EndTurn,
    playerId: 'imre',
    metadata: { round: 3, buildLimit: 5, buildLimitRaised: true, removed: true, gameEnds: false }
}
const endGame: EndGame = {
    ...system,
    type: ActionType.EndGame,
    metadata: { round: 10, awards: [], ranking: [], winningPlayerIds: ['dana', 'imre'] }
}

// One action of every type, with the words it adds to its history line.
const EVERY_TYPE: Record<ActionType, { action: GameAction; words: string[] }> = {
    [ActionType.ChooseAction]: { action: choose, words: ['Dana', 'Start'] },
    [ActionType.BuildTrack]: { action: build, words: ['2 cubes $7', 'Trieste, Ljubljana'] },
    [ActionType.BuildNothing]: { action: buildNothing, words: ['nothing'] },
    [ActionType.PurchaseInterest]: { action: purchase, words: ['Craiova $3'] },
    [ActionType.BuyNothing]: { action: buyNothing, words: ['nothing'] },
    [ActionType.ChooseOrientExpressRoute]: {
        action: route,
        words: [
            'Orient Express: Dana → Rhys → Ann → Rhys → Tovah',
            'Dana +$5, Rhys +$10, Ann +$5, Tovah +$5',
            'Rhys: 1 loan forgiven'
        ]
    },
    [ActionType.CollectIncome]: { action: income, words: ['Income $32'] },
    [ActionType.PayInterest]: { action: interest, words: ['interest $3', '2 loans taken'] },
    [ActionType.PayOffLoan]: { action: payOff, words: ['paid off a loan'] },
    [ActionType.KeepLoans]: { action: keep, words: [] },
    [ActionType.EndTurn]: { action: endTurn, words: ['Imre is out', 'Build limit 5'] },
    [ActionType.EndGame]: {
        action: endGame,
        words: ['Game over', 'Dana and Imre share the win']
    }
}

describe('each action’s description', () => {
    it.each(Object.values(ActionType))('describes %s in the history’s words', (type) => {
        const { action, words } = EVERY_TYPE[type]
        expect(action.type).toBe(type)
        expect(describeAction(action, name)).toEqual(words)
    })

    it('leaves out the cities a build did not reach, and an ordinary end of turn', () => {
        const plain: BuildTrack = { ...build, hexes: ['hex.3-5'] }
        expect(describeAction(plain, name)).toEqual(['1 cube $7'])
        const quiet: EndTurn = {
            ...endTurn,
            metadata: {
                round: 3,
                buildLimit: 8,
                buildLimitRaised: false,
                removed: false,
                gameEnds: false
            }
        }
        expect(describeAction(quiet, name)).toEqual([])
    })

    it('says only what happened: no word of why the rules allow it', () => {
        const words = Object.values(EVERY_TYPE).flatMap(({ action }) =>
            describeAction(action, name)
        )
        for (const word of words) {
            expect(word).not.toMatch(/because|must|may|rule|can't|cannot|since/i)
        }
    })
})

describe('the cards an action turned face down', () => {
    it('lists the build’s paid and void cards, and a purchase that paid at once', () => {
        expect(cardsTurned(build)).toEqual(['Ljubljana $4 · paid', 'Rijeka $3 · void'])
        expect(cardsTurned(purchase)).toEqual([])
        const redeemed: PurchaseInterest = {
            ...purchase,
            metadata: {
                round: 7,
                price: 3,
                loansTaken: 0,
                redeemed: true,
                incomeGained: 3,
                incomeMarkersTaken: 0
            }
        }
        expect(cardsTurned(redeemed)).toEqual(['Craiova $3 · paid'])
        expect(cardsTurned(choose)).toEqual([])
    })
})
