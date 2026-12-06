import {
    IBERIAN_MAP,
    BUSINESS_INTERESTS,
    hasCubeIn,
    type IberianRailwaysGameState,
    type CardHolding,
    type CardId,
    type HexId,
    type HexKind
} from '@tabletop/iberian-railways'

// What a card shows: nobody's yet, held face up, paid (face down with its holder's cube in its
// city) or lost (face down without it).
export type CardStatus = 'open' | 'held' | 'paid' | 'lost'

export type CardView = {
    cardId: CardId
    hexId: HexId
    name: string
    value: number
    kind: HexKind
    holder: string | undefined
    status: CardStatus
}

// The engine keeps only face up or down: a card turned face down paid its holder if their cube
// is in its city, and otherwise was lost when the city filled without them.
export function cardStatus(
    holding: CardHolding | undefined,
    hexId: HexId,
    track: IberianRailwaysGameState['track']
): CardStatus {
    if (!holding) {
        return 'open'
    }
    if (holding.faceUp) {
        return 'held'
    }
    return hasCubeIn(track, hexId, holding.playerId) ? 'paid' : 'lost'
}

// Every card, the highest value first, each value's cards by city name.
export function cardViews(state: Pick<IberianRailwaysGameState, 'track' | 'cards'>): CardView[] {
    return BUSINESS_INTERESTS.map((card) => {
        const holding = state.cards[card.id]
        return {
            cardId: card.id,
            hexId: card.hexId,
            name: IBERIAN_MAP.nameOf(card.hexId) ?? card.id,
            value: card.value,
            kind: IBERIAN_MAP.kind(card.hexId),
            holder: holding?.playerId,
            status: cardStatus(holding, card.hexId, state.track)
        }
    }).toSorted((a, b) => b.value - a.value || a.name.localeCompare(b.name))
}
