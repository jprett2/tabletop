import { assertExists } from '@tabletop/common'

export const SHARES_PER_RAILROAD = 5

// Each railroad has sixteen cubes; one marks its income and is never placed on a link.
export const TRACK_CUBES_PER_RAILROAD = 15

export const BUILDS_PER_OPERATION = 3
export const BUYS_PER_OPERATION = 3

const STARTING_CASH: Readonly<Record<number, number>> = { 3: 33, 4: 25, 5: 20 }

// What a city pays each railroad reaching it, by how many railroads reach it: one, two, three
// or more.
const CITY_VALUES: readonly number[] = [3, 2, 1]

export function startingCash(playerCount: number): number {
    const cash = STARTING_CASH[playerCount]
    assertExists(cash, `No starting cash for ${playerCount} players`)
    return cash
}

export function cityValue(railroadCount: number): number {
    if (railroadCount === 0) {
        return 0
    }
    return CITY_VALUES[Math.min(railroadCount, CITY_VALUES.length) - 1]
}
