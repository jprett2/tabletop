import { assert, type GameAction } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { ActionSpace } from '../data/actionSpaces.js'
import type { CardId } from '../data/cards.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type {
    BalkanRailwaysGameState,
    HydratedBalkanRailwaysGameState
} from '../model/gameState.js'
import { BK } from '../testing/balkanHexes.js'
import { trackOf } from '../testing/fixtureMap.js'
import { runAction, stateWithPlayers, type PlayerChanges } from '../testing/fixtures.js'
import {
    HydratedPurchaseInterest,
    isPurchaseInterest,
    type PurchaseInterestMetadata
} from './purchaseInterest.js'

const RIJEKA_CARD: CardId = 'card.rijeka'

// Dana's turn after choosing Purchase: $0 and no loans unless the spec says otherwise.
function purchasing(
    changes: Partial<BalkanRailwaysGameState> = {},
    players: PlayerChanges = {}
): HydratedBalkanRailwaysGameState {
    return stateWithPlayers(
        { ...players, dana: { lastAction: ActionSpace.Purchase, ...players.dana } },
        { machineState: MachineState.Purchasing, ...changes }
    )
}

// The state once the purchase itself has run, before the income step.
function buy(state: HydratedBalkanRailwaysGameState, cardId: CardId = RIJEKA_CARD) {
    const run = runAction(state, { type: ActionType.PurchaseInterest, playerId: 'dana', cardId })
    return { after: run.afterAction, processed: run.processed }
}

function metadataOf(action: GameAction | undefined): PurchaseInterestMetadata {
    assert(isPurchaseInterest(action) && action.metadata, 'The first action is a purchase')
    return action.metadata
}

describe('buying a Business Interest (rules-interpretations.md, Business Interests)', () => {
    it('buys an open card for its value, taking the loans to pay, and holds it face up', () => {
        const { after, processed } = buy(purchasing())
        expect(after.cards[RIJEKA_CARD]).toEqual({ playerId: 'dana', faceUp: true })
        expect(after.getPlayerState('dana')).toMatchObject({ cash: 2, loans: 1, income: 0 })
        expect(metadataOf(processed[0])).toEqual({
            round: 1,
            price: 3,
            loansTaken: 1,
            redeemed: false,
            incomeGained: 0,
            incomeMarkersTaken: 0
        })
    })

    it('pays a card at once, face down, when the buyer already has a cube in its city', () => {
        const state = purchasing({ track: trackOf([BK.rijeka, 'dana']) }, { dana: { cash: 5 } })
        const { after, processed } = buy(state)
        expect(after.cards[RIJEKA_CARD]).toEqual({ playerId: 'dana', faceUp: false })
        expect(after.getPlayerState('dana')).toMatchObject({ cash: 2, loans: 0, income: 3 })
        expect(metadataOf(processed[0])).toMatchObject({ redeemed: true, incomeGained: 3 })
    })

    it('sells a card whose city still has room for the buyer', () => {
        const { after } = buy(purchasing({ track: trackOf([BK.rijeka, 'rhys']) }))
        expect(after.cards[RIJEKA_CARD]).toEqual({ playerId: 'dana', faceUp: true })
    })

    it('refuses a card already bought', () => {
        const state = purchasing({ cards: { [RIJEKA_CARD]: { playerId: 'rhys', faceUp: true } } })
        expect(() => buy(state)).toThrow(/: card-bought$/)
    })

    it('refuses a card whose city is full without the buyer', () => {
        const state = purchasing({ track: trackOf([BK.rijeka, 'rhys'], [BK.rijeka, 'ann']) })
        expect(() => buy(state)).toThrow(/: hex-full$/)
    })

    it('refuses an insolvent buyer, whom any payment would take to a 17th loan, and offers only buying nothing', () => {
        const state = purchasing({}, { dana: { loans: 16 } })
        expect(() => buy(state)).toThrow(/: insolvent$/)
        expect(HydratedPurchaseInterest.canPurchase(state, 'dana')).toBe(false)
        const { after } = runAction(state, { type: ActionType.BuyNothing, playerId: 'dana' })
        expect(after.cards).toEqual({})
        expect(after.getPlayerState('dana')).toMatchObject({ cash: 0, loans: 16 })
    })

    it('lets a player buy nothing', () => {
        const { after } = runAction(purchasing(), { type: ActionType.BuyNothing, playerId: 'dana' })
        expect(after.cards).toEqual({})
    })

    it('refuses a purchase outside the Purchasing state', () => {
        const state = purchasing({ machineState: MachineState.Building })
        expect(() => buy(state)).toThrow(/not valid in state Building/)
    })
})
