import * as Type from 'typebox'
import { ActionSpace, type BuildAction } from '../data/actionSpaces.js'
import type { BoardMap } from '../data/boardMap.js'
import { BUSINESS_INTERESTS, CardId, type BusinessInterest } from '../data/cards.js'
import { HexId } from '../data/hexes.js'
import { RULE_TABLES } from '../data/ruleTables.js'
import type { TrackCube } from '../model/gameState.js'
import { cardsRedeemed, type CardHoldings } from './businessInterests.js'
import { cubesIn } from './railways.js'

export type HexIncome = Type.Static<typeof HexIncome>
export const HexIncome = Type.Object({ hexId: HexId, amount: Type.Integer({ minimum: 0 }) })

export type CardIncome = Type.Static<typeof CardIncome>
export const CardIncome = Type.Object({ cardId: CardId, amount: Type.Integer({ minimum: 0 }) })

// What one build adds to its builder's income, by source.
export type BuildIncome = Type.Static<typeof BuildIncome>
export const BuildIncome = Type.Object({
    hexes: Type.Array(HexIncome),
    mergeBonus: Type.Integer({ minimum: 0 }),
    cards: Type.Array(CardIncome)
})

export type IncomeTrack = { income: number; incomeMarkers: number }
export type IncomeRaise = IncomeTrack & { gained: number; markersTaken: number }

// Judged on the track before the build's cubes are placed. The merge bonus is paid once however
// many railways a Merge joins.
export function buildIncome(
    map: BoardMap,
    track: readonly TrackCube[],
    cards: CardHoldings,
    playerId: string,
    action: BuildAction,
    hexIds: readonly HexId[],
    interests: readonly BusinessInterest[] = BUSINESS_INTERESTS
): BuildIncome {
    return {
        hexes: hexIds.flatMap((hexId) => urbanIncome(map, track, hexId)),
        mergeBonus: action === ActionSpace.Merge ? RULE_TABLES.mergeBonus : 0,
        cards: cardsRedeemed(cards, playerId, hexIds, interests).map((card) => ({
            cardId: card.id,
            amount: card.value
        }))
    }
}

export function incomeGained(income: BuildIncome): number {
    return [...income.hexes, ...income.cards].reduce(
        (total, { amount }) => total + amount,
        income.mergeBonus
    )
}

// Income rises by the amount, taking a supply cube as a marker each time it first passes a
// threshold; with no cube to take, it stops at that threshold.
export function incomeAfterRaise(track: IncomeTrack, supply: number, amount: number): IncomeRaise {
    let income = track.income + amount
    let incomeMarkers = track.incomeMarkers
    let markersTaken = 0
    for (const [index, threshold] of RULE_TABLES.incomeMarkerThresholds.entries()) {
        const markersPastThreshold = RULE_TABLES.startingIncomeMarkers + index + 1
        if (income <= threshold || incomeMarkers >= markersPastThreshold) {
            continue
        }
        if (markersTaken === supply) {
            income = threshold
            break
        }
        incomeMarkers += 1
        markersTaken += 1
    }
    return { income, incomeMarkers, gained: income - track.income, markersTaken }
}

// The hex's first figure to the first railway in it, its second to every later one.
function urbanIncome(map: BoardMap, track: readonly TrackCube[], hexId: HexId): HexIncome[] {
    const income = map.rule(hexId).income
    if (!income) {
        return []
    }
    const amount = cubesIn(track, hexId).length === 0 ? income.first : income.second
    return [{ hexId, amount }]
}
