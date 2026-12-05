import { assert } from '@tabletop/common'

export const PLAYER_COUNTS = [3, 4, 5, 6] as const
export type PlayerCount = (typeof PLAYER_COUNTS)[number]

// Setup: the cubes each player draws from the bag.
export const OPENING_DRAW: Readonly<Record<PlayerCount, number>> = { 3: 10, 4: 8, 5: 6, 6: 5 }

// Stock Limit: the most shares a player should hold; each one over costs points at the end.
export const STOCK_LIMIT: Readonly<Record<PlayerCount, number>> = { 3: 20, 4: 15, 5: 12, 6: 10 }

export function isPlayerCount(count: number): count is PlayerCount {
    return PLAYER_COUNTS.some((known) => known === count)
}

function assertPlayerCount(count: number): PlayerCount {
    assert(isPlayerCount(count), `SNCF has no table row for ${count} players`)
    return count
}

// Setup: the cubes each player draws for the player count (rules-interpretations: The opening
// draw).
export function openingDraw(playerCount: number): number {
    return OPENING_DRAW[assertPlayerCount(playerCount)]
}

// Stock Limit: the most shares a player should hold for the player count.
export function stockLimit(playerCount: number): number {
    return STOCK_LIMIT[assertPlayerCount(playerCount)]
}
