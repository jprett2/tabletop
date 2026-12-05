import { assert } from '@tabletop/common'
import { SHARES_PER_RAILROAD } from './economy.js'
import type { RailroadState } from './railroadState.js'

export function sharesHeld(railroad: RailroadState, playerId: string): number {
    return railroad.owners.filter((owner) => owner === playerId).length
}

export function unsoldShares(railroad: RailroadState): number {
    return SHARES_PER_RAILROAD - railroad.owners.length
}

export function allSharesHeld(railroads: readonly RailroadState[]): boolean {
    return railroads.every((railroad) => unsoldShares(railroad) === 0)
}

// Gives the buyer one share and runs the presidency check, returning whether the President
// changed. The President's share counts as one share, so the new President's swap of an
// ordinary share for it changes no holding; a tie keeps the President.
export function addShareholder(railroad: RailroadState, buyerId: string): boolean {
    railroad.owners.push(buyerId)
    const presidentId = railroad.presidentId
    if (
        presidentId !== undefined &&
        sharesHeld(railroad, buyerId) <= sharesHeld(railroad, presidentId)
    ) {
        return false
    }
    railroad.presidentId = buyerId
    return true
}

// Unsold shares earn nothing, so only the shares players hold divide the treasury.
export function maximumDividendPerShare(treasury: number, playerHeldShares: number): number {
    assert(playerHeldShares > 0, 'Only a railroad with shareholders pays dividends')
    return Math.floor(treasury / playerHeldShares)
}
