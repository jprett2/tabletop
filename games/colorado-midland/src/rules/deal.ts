import { shuffle, type RandomFunction } from '@tabletop/common'
import { CLAIMS, countByDistrict, type ClaimCounts } from '../data/claims.js'
import { CLAIMS_DEALT, type PlayerCount } from '../data/playerCounts.js'

export type Deal = {
    // One Holding per seat, in the order the seats were given.
    holdings: ClaimCounts[]
    setAside: ClaimCounts
}

// Setup: every claim is shuffled and dealt, each seat its share, and the five left over are set
// aside out of the game (rules-interpretations: The deal). Claims of one district are alike, so
// each share is kept as counts (rules-interpretations: Claims are counts).
export function dealClaims(playerCount: PlayerCount, random: RandomFunction): Deal {
    const deck = CLAIMS.map((claim) => claim.id)
    shuffle(deck, random)
    const share = CLAIMS_DEALT[playerCount]
    return {
        holdings: Array.from({ length: playerCount }, (_, seat) =>
            countByDistrict(deck.slice(seat * share, (seat + 1) * share))
        ),
        setAside: countByDistrict(deck.slice(playerCount * share))
    }
}
