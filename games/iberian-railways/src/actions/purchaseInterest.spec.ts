import { assert, type GameAction } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { ActionSpace } from '../data/actionSpaces.js'
import type { CardId } from '../data/cards.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type {
    IberianRailwaysGameState,
    HydratedIberianRailwaysGameState
} from '../model/gameState.js'
import { BK } from '../testing/iberianHexes.js'
import { trackOf } from '../testing/fixtureMap.js'
import { runAction, stateWithPlayers, type PlayerChanges } from '../testing/fixtures.js'
import {
    HydratedPurchaseInterest,
    isPurchaseInterest,
    type PurchaseInterestMetadata
} from './purchaseInterest.js'

const CORDOBA_CARD: CardId = 'card.cordoba'

// Dana's turn after choosing Purchase: $0 and no loans unless the spec says otherwise.
function purchasing(
    changes: Partial<IberianRailwaysGameState> = {},
    players: PlayerChanges = {}
): HydratedIberianRailwaysGameState {
    return stateWithPlayers(
        { ...players, dana: { lastAction: ActionSpace.Purchase, ...players.dana } },
        { machineState: MachineState.Purchasing, ...changes }
    )
}

// The state once the purchase itself has run, before the income step.
function buy(state: HydratedIberianRailwaysGameState, cardId: CardId = CORDOBA_CARD) {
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
        expect(after.cards[CORDOBA_CARD]).toEqual({ playerId: 'dana', faceUp: true })
        expect(after.getPlayerState('dana')).toMatchObject({ cash: 2, loans: 1, income: 0 })
        expect(metadataOf(processed[0])).toEqual({
            round: 1,
            price: 3,
            loansTaken: 1,
            redeemed: false,
            dead: false,
            incomeGained: 0,
            incomeMarkersTaken: 0
        })
    })

    it('pays a card at once, face down, when the buyer already has a cube in its city', () => {
        const state = purchasing({ track: trackOf([BK.cordoba, 'dana']) }, { dana: { cash: 5 } })
        const { after, processed } = buy(state)
        expect(after.cards[CORDOBA_CARD]).toEqual({ playerId: 'dana', faceUp: false })
        expect(after.getPlayerState('dana')).toMatchObject({ cash: 2, loans: 0, income: 3 })
        expect(metadataOf(processed[0])).toMatchObject({
            redeemed: true,
            dead: false,
            incomeGained: 3
        })
    })

    it('sells a card whose city still has room for the buyer', () => {
        const { after } = buy(purchasing({ track: trackOf([BK.cordoba, 'rhys']) }))
        expect(after.cards[CORDOBA_CARD]).toEqual({ playerId: 'dana', faceUp: true })
    })

    it('lets a player hold several cards', () => {
        const state = purchasing({ cards: { 'card.lisbon': { playerId: 'dana', faceUp: true } } })
        const { after } = buy(state)
        expect(after.cards).toEqual({
            'card.lisbon': { playerId: 'dana', faceUp: true },
            [CORDOBA_CARD]: { playerId: 'dana', faceUp: true }
        })
    })

    it('refuses a card already bought', () => {
        const state = purchasing({ cards: { [CORDOBA_CARD]: { playerId: 'rhys', faceUp: true } } })
        expect(() => buy(state)).toThrow(/: card-bought$/)
    })

    it('sells a card whose city is full without the buyer, face down at once and paying nothing', () => {
        const state = purchasing({ track: trackOf([BK.cordoba, 'rhys'], [BK.cordoba, 'ann']) })
        const { after, processed } = buy(state)
        expect(after.cards[CORDOBA_CARD]).toEqual({ playerId: 'dana', faceUp: false })
        expect(after.getPlayerState('dana')).toMatchObject({ cash: 2, loans: 1, income: 0 })
        expect(metadataOf(processed[0])).toEqual({
            round: 1,
            price: 3,
            loansTaken: 1,
            redeemed: false,
            dead: true,
            incomeGained: 0,
            incomeMarkersTaken: 0
        })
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
