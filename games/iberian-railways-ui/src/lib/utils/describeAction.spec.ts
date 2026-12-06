import { describe, expect, it } from 'vitest'
import { ActionSource, type GameAction } from '@tabletop/common'
import {
    ActionSpace,
    ActionType,
    type BuildNothing,
    type BuildTrack,
    type BuyNothing,
    type ChooseAction,
    type CollectIncome,
    type EndGame,
    type EndTurn,
    type KeepLoans,
    type PayInterest,
    type PayOffLoan,
    type PurchaseInterest
} from '@tabletop/iberian-railways'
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
    // Ciudad Real, a hills hex, Córdoba.
    hexes: ['hex.11-17', 'hex.12-16', 'hex.13-15'],
    metadata: {
        round: 7,
        action: ActionSpace.Expand,
        price: 27,
        loansTaken: 5,
        income: { hexes: [], mergeBonus: 0, cards: [{ cardId: 'card.cordoba', amount: 3 }] },
        incomeGained: 9,
        incomeMarkersTaken: 0,
        cardsVoided: ['card.malaga']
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
    cardId: 'card.porto',
    metadata: {
        round: 7,
        price: 4,
        loansTaken: 0,
        redeemed: true,
        dead: false,
        incomeGained: 4,
        incomeMarkersTaken: 0
    }
}
const buyNothing: BuyNothing = {
    ...base,
    type: ActionType.BuyNothing,
    playerId: 'ann',
    metadata: { round: 7 }
}
const income: CollectIncome = {
    ...system,
    type: ActionType.CollectIncome,
    playerId: 'tovah',
    metadata: { round: 7, amount: 12 }
}
const interest: PayInterest = {
    ...system,
    type: ActionType.PayInterest,
    playerId: 'tovah',
    metadata: { round: 7, interest: 19, loansTaken: 1, paid: 13, unpaid: 6 }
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
    [ActionType.ChooseAction]: { action: choose, words: ['Dana chose Start'] },
    [ActionType.BuildTrack]: {
        action: build,
        words: ['Dana built 3', '$27', '5 loans', 'reached Ciudad Real, Córdoba', 'income +$9']
    },
    [ActionType.BuildNothing]: { action: buildNothing, words: ['Rhys built nothing'] },
    [ActionType.PurchaseInterest]: {
        action: purchase,
        words: ['Ann bought Porto', '$4', 'income +$4']
    },
    [ActionType.BuyNothing]: { action: buyNothing, words: ['Ann bought nothing'] },
    [ActionType.CollectIncome]: { action: income, words: ['Tovah: income $12'] },
    [ActionType.PayInterest]: {
        action: interest,
        words: ['interest $19', '1 loan', '$6 forgiven']
    },
    [ActionType.PayOffLoan]: { action: payOff, words: ['Tovah paid off a loan'] },
    [ActionType.KeepLoans]: { action: keep, words: [] },
    [ActionType.EndTurn]: { action: endTurn, words: ['Imre is out'] },
    [ActionType.EndGame]: { action: endGame, words: ['Dana and Imre share the win'] }
}

describe('each action’s description', () => {
    it.each(Object.values(ActionType))('describes %s in the history’s words', (type) => {
        const { action, words } = EVERY_TYPE[type]
        expect(action.type).toBe(type)
        expect(describeAction(action, name)).toEqual(words)
    })

    it('leaves out the cities a build did not reach, and an ordinary end of turn', () => {
        const plain: BuildTrack = { ...build, hexes: ['hex.12-16'] }
        expect(describeAction(plain, name)).toEqual([
            'Dana built 1',
            '$27',
            '5 loans',
            'income +$9'
        ])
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
    const holders: Record<string, string> = { 'card.malaga': 'tovah' }
    const holderOf = (cardId: string) => holders[cardId]

    it('lists the build’s paid and lost cards, the lost one named by its holder', () => {
        expect(cardsTurned(build, name, holderOf)).toEqual([
            "Dana's Córdoba card paid +$3",
            "Tovah's Málaga card is lost"
        ])
        expect(cardsTurned(choose, name, holderOf)).toEqual([])
    })

    it('lists a purchase only when the card is lost at once; one that pays shows in its line', () => {
        expect(cardsTurned(purchase, name, holderOf)).toEqual([])
        const dead: PurchaseInterest = {
            ...purchase,
            metadata: {
                round: 7,
                price: 4,
                loansTaken: 0,
                redeemed: false,
                dead: true,
                incomeGained: 0,
                incomeMarkersTaken: 0
            }
        }
        expect(cardsTurned(dead, name, holderOf)).toEqual(["Ann's Porto card is lost"])
    })
})
