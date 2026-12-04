import { assertExists, shuffle, type RandomFunction } from '@tabletop/common'
import { CLAIMS, type ClaimId } from '../data/claims.js'
import { CLAIMS_DEALT, type PlayerCount } from '../data/playerCounts.js'

export type Deal = {
    // One Holding per seat, in the order the seats were given.
    holdings: ClaimId[][]
    setAside: ClaimId[]
}

const CLAIM_ORDER: ReadonlyMap<ClaimId, number> = new Map(
    CLAIMS.map((claim, index) => [claim.id, index])
)

// Holdings are laid out grouped by district, so they are kept in claim order.
export function inClaimOrder(claimIds: readonly ClaimId[]): ClaimId[] {
    return claimIds.toSorted((a, b) => claimOrder(a) - claimOrder(b))
}

// Setup: every claim is shuffled and dealt, each seat its share, and the five left over are set
// aside out of the game.
export function dealClaims(playerCount: PlayerCount, random: RandomFunction): Deal {
    const deck = CLAIMS.map((claim) => claim.id)
    shuffle(deck, random)
    const share = CLAIMS_DEALT[playerCount]
    return {
        holdings: Array.from({ length: playerCount }, (_, seat) =>
            inClaimOrder(deck.slice(seat * share, (seat + 1) * share))
        ),
        setAside: inClaimOrder(deck.slice(playerCount * share))
    }
}

function claimOrder(claimId: ClaimId): number {
    const order = CLAIM_ORDER.get(claimId)
    assertExists(order, `No claim ${claimId}`)
    return order
}
