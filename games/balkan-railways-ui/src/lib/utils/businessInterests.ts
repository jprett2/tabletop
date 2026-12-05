import {
    BALKAN_MAP,
    BUSINESS_INTERESTS,
    hasCubeIn,
    hexCoordinates,
    type BalkanRailwaysGameState,
    type CardHolding,
    type CardId,
    type HexId,
    type HexKind
} from '@tabletop/balkan-railways'

// What a card shows: nobody's yet, held face up, paid (face down with its holder's cube in its
// city) or void (face down without it).
export type CardStatus = 'open' | 'held' | 'paid' | 'void'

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
// is in its city, and otherwise went void when the city filled without them.
export function cardStatus(
    holding: CardHolding | undefined,
    hexId: HexId,
    track: BalkanRailwaysGameState['track']
): CardStatus {
    if (!holding) {
        return 'open'
    }
    if (holding.faceUp) {
        return 'held'
    }
    return hasCubeIn(track, hexId, holding.playerId) ? 'paid' : 'void'
}

// Every card, west to east by its city's place on the board (north first where two share a
// column).
export function cardViews(state: Pick<BalkanRailwaysGameState, 'track' | 'cards'>): CardView[] {
    return BUSINESS_INTERESTS.map((card) => {
        const holding = state.cards[card.id]
        return {
            cardId: card.id,
            hexId: card.hexId,
            name: BALKAN_MAP.nameOf(card.hexId) ?? card.id,
            value: card.value,
            kind: BALKAN_MAP.kind(card.hexId),
            holder: holding?.playerId,
            status: cardStatus(holding, card.hexId, state.track)
        }
    }).toSorted((a, b) => {
        const from = hexCoordinates(a.hexId)
        const to = hexCoordinates(b.hexId)
        return from.dcol - to.dcol || from.row - to.row
    })
}
