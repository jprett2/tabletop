import type { BoardMap } from '../data/boardMap.js'
import { BUSINESS_INTERESTS, type BusinessInterest, type CardId } from '../data/cards.js'
import type { HexId } from '../data/hexes.js'
import type { CardHolding, TrackCube } from '../model/gameState.js'
import { hasCubeIn, hasRoomIn } from './railways.js'

export type CardHoldings = Readonly<Record<CardId, CardHolding>>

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

// Face-up cards whose hex has filled without their holder: they can never pay.
export function cardsVoided(
    map: BoardMap,
    track: readonly TrackCube[],
    cards: CardHoldings,
    interests: readonly BusinessInterest[] = BUSINESS_INTERESTS
): BusinessInterest[] {
    return interests.filter((card) => {
        const holding = cards[card.id]
        return (
            holding?.faceUp === true &&
            !hasRoomIn(map, track, card.hexId) &&
            !hasCubeIn(track, card.hexId, holding.playerId)
        )
    })
}
