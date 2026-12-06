import { assert } from '@tabletop/common'

export enum Decision {
    Stock = 'Stock',
    Ranch = 'Ranch',
    Track = 'Track'
}

export const DECISIONS: readonly Decision[] = [Decision.Stock, Decision.Ranch, Decision.Track]

// Rulings, Decision track lengths: the moves from Start to End.
export const DECISION_STEPS_TO_END: Readonly<Record<Decision, number>> = {
    [Decision.Stock]: 3,
    [Decision.Ranch]: 4,
    [Decision.Track]: 5
}

export const BASE_TRACK_COST = 2
export const ROUNDS = 8
export const RANCH_MARKERS = 22
export const RANCHES_TAKEN_TO_OPEN_TEXAS_PACIFIC = 6
export const RANCH_INCOME = 1

// End of game: the thresholds checked after General Dividends.
export const RAILROADS_OUT_OF_TRACK_TO_END = 3
export const RAILROADS_SOLD_OUT_TO_END = 4
export const RANCHES_LEFT_TO_END = 7

export const MIN_PLAYERS = 2
export const MAX_PLAYERS = 6
const STARTING_CASH_TO_SHARE = 120

// Setup: $60, $40, $30, $24 or $20 each for 2 to 6 players, $120 shared between them.
export function startingCash(playerCount: number): number {
    assert(
        playerCount >= MIN_PLAYERS && playerCount <= MAX_PLAYERS,
        `Texas & Pacific has no setup for ${playerCount} players`
    )
    return STARTING_CASH_TO_SHARE / playerCount
}
