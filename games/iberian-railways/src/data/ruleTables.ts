import { ActionSpace } from './actionSpaces.js'

// The rules system's printed tables and figures. Rule code reads them from here, so another map
// of the same system can copy the engine with its own figures.

export type AwardId =
    | 'most-income'
    | 'most-cash'
    | 'longest-run'
    | 'most-towns'
    | 'most-minor-cities'
    | 'most-major-cities'
    | 'most-business-interests'

export type Award = {
    readonly id: AwardId
    readonly victoryPoints: number
}

export const RULE_TABLES = {
    // The total price of a build by its cube count: index 0 is one cube.
    buildPrices: [3, 7, 12, 18, 25, 33, 42, 52],
    buildLimit: { start: 3, maximum: 8 },
    // Added to the price of each new cube placed in a hex that already holds a cube.
    occupiedSurcharge: 1,
    // Interest due by the number of loans held: index 0 is no loan.
    interestByLoans: [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 12, 13, 14, 16, 17, 19, 25],
    loanAmount: 5,
    payOffPrice: 6,
    // A player at the most loans is insolvent; at the end of their turn, income below the floor
    // removes them.
    maxLoans: 16,
    removalIncomeFloor: 26,
    cubesPerPlayer: 31,
    // From setup one cube marks the loans held and one the income; the rest are the supply.
    loanTrackCubes: 1,
    startingIncomeMarkers: 1,
    // Every locomotive starts in this box, so no first action can be it.
    startingActionSpace: ActionSpace.Expand,
    // Income markers are one per started band of income: passing each further multiple of the
    // band takes another supply cube as a marker, with no upper count.
    incomeMarkerBand: 20,
    // The fewest urban hexes a Start and an Expand reach, and the fewest railways a Merge joins.
    startUrbanHexes: 2,
    expandUrbanHexes: 1,
    mergeRailways: 2,
    mergeBonus: 1,
    // Unpaid loans each lower the cash total the cash award compares.
    cashAwardLoanPenalty: 20,
    awards: [
        { id: 'most-income', victoryPoints: 1 },
        { id: 'most-cash', victoryPoints: 2 },
        { id: 'longest-run', victoryPoints: 1 },
        { id: 'most-towns', victoryPoints: 1 },
        { id: 'most-minor-cities', victoryPoints: 1 },
        { id: 'most-major-cities', victoryPoints: 1 },
        { id: 'most-business-interests', victoryPoints: 1 }
    ]
} as const satisfies {
    buildPrices: readonly number[]
    buildLimit: { start: number; maximum: number }
    interestByLoans: readonly number[]
    awards: readonly Award[]
    [figure: string]: unknown
}
