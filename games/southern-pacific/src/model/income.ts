import * as Type from 'typebox'
import { assertExists } from '@tabletop/common'
import { RailroadId } from '../maps/types.js'
import { cityValue } from './economy.js'
import { RAILROAD_ORDER } from './railroads.js'
import { railroadReach, type TrackState } from './track.js'

export type RailroadIncome = Type.Static<typeof RailroadIncome>
export const RailroadIncome = Type.Object({
    railroadId: Type.Enum(RailroadId),
    income: Type.Number()
})

// A railroad's income before and after a build or a sale.
export type IncomeChange = Type.Static<typeof IncomeChange>
export const IncomeChange = Type.Object({
    railroadId: Type.Enum(RailroadId),
    before: Type.Number(),
    after: Type.Number()
})

export function incomeChanges(
    before: readonly RailroadIncome[],
    after: readonly RailroadIncome[]
): IncomeChange[] {
    return before.map(({ railroadId, income }) => {
        const later = after.find((candidate) => candidate.railroadId === railroadId)
        assertExists(later, `No income after the change for ${railroadId}`)
        return { railroadId, before: income, after: later.income }
    })
}

export function cityRailroadCount(state: TrackState, cityId: string): number {
    return RAILROAD_ORDER.filter((railroadId) => railroadReach(state, railroadId).has(cityId))
        .length
}

export function cityIncome(state: TrackState, cityId: string): number {
    return cityValue(cityRailroadCount(state, cityId))
}

export function railroadIncome(state: TrackState, railroadId: RailroadId): number {
    return [...railroadReach(state, railroadId)].reduce(
        (sum, cityId) => sum + cityIncome(state, cityId),
        0
    )
}

// Every railroad's income, in Railroad Order: a build or sale can change any of them.
export function railroadIncomes(state: TrackState): RailroadIncome[] {
    return RAILROAD_ORDER.map((railroadId) => ({
        railroadId,
        income: railroadIncome(state, railroadId)
    }))
}
