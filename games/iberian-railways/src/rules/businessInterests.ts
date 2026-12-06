import { assertExists } from '@tabletop/common'
import type { BoardMap } from '../data/boardMap.js'
import { BUSINESS_INTERESTS, type BusinessInterest, type CardId } from '../data/cards.js'
import type { HexId } from '../data/hexes.js'
import { RULE_TABLES } from '../data/ruleTables.js'
import type { CardHolding, TrackCube } from '../model/gameState.js'
import { paymentLoans } from './money.js'
import { hasCubeIn, hasRoomIn } from './railways.js'

export type CardHoldings = Readonly<Record<CardId, CardHolding>>

// The purchase test's clauses in order; the first that fails is the reason.
export type PurchaseRefusal = 'insolvent' | 'unknown-card' | 'card-bought' | 'over-loan-limit'

export type Buyer = {
    readonly playerId: string
    readonly cash: number
    readonly loans: number
}

export function businessInterest(
    cardId: CardId,
    interests: readonly BusinessInterest[] = BUSINESS_INTERESTS
): BusinessInterest {
    const card = interests.find((candidate) => candidate.id === cardId)
    assertExists(card, `No Business Interest ${cardId}`)
    return card
}

// A card nobody holds yet, bought for its value with any loans needed. A card whose hex the
// buyer can no longer enter may still be bought; it is dead at once.
export function purchaseRefusal(
    cards: CardHoldings,
    buyer: Buyer,
    cardId: CardId,
    interests: readonly BusinessInterest[] = BUSINESS_INTERESTS
): PurchaseRefusal | undefined {
    if (buyer.loans >= RULE_TABLES.maxLoans) {
        return 'insolvent'
    }
    const card = interests.find((candidate) => candidate.id === cardId)
    if (!card) {
        return 'unknown-card'
    }
    if (cards[cardId]) {
        return 'card-bought'
    }
    return paymentLoans(buyer.cash, buyer.loans, card.value) === undefined
        ? 'over-loan-limit'
        : undefined
}

// The face-up cards the player holds for hexes they are entering: each pays its value once.
export function cardsRedeemed(
    cards: CardHoldings,
    playerId: string,
    hexIds: readonly HexId[],
    interests: readonly BusinessInterest[] = BUSINESS_INTERESTS
): BusinessInterest[] {
    return interests.filter((card) => {
        const holding = cards[card.id]
        return holding?.playerId === playerId && holding.faceUp && hexIds.includes(card.hexId)
    })
}

// Whether the card's hex is full without the player, so the card can never pay them.
export function cardClosedTo(
    map: BoardMap,
    track: readonly TrackCube[],
    card: BusinessInterest,
    playerId: string
): boolean {
    return !hasRoomIn(map, track, card.hexId) && !hasCubeIn(track, card.hexId, playerId)
}

// Face-up cards whose hex has filled without their holder: they can never pay.
export function cardsVoided(
    map: BoardMap,
    track: readonly TrackCube[],
    cards: CardHoldings,
    interests: readonly BusinessInterest[] = BUSINESS_INTERESTS
): BusinessInterest[] {
    return interests.filter((card) => {
        const holding = cards[card.id]
        return holding?.faceUp === true && cardClosedTo(map, track, card, holding.playerId)
    })
}
