import { ActionSpace, type BuildAction } from '../data/actionSpaces.js'
import type { BoardMap } from '../data/boardMap.js'
import { BUSINESS_INTERESTS, type BusinessInterest, type CardId } from '../data/cards.js'
import type { HexId } from '../data/hexes.js'
import { RULE_TABLES } from '../data/ruleTables.js'
import type { CardHolding, TrackCube } from '../model/gameState.js'
import { cubesIn } from './railways.js'

export type HexIncome = { hexId: HexId; amount: number }
export type CardIncome = { cardId: CardId; amount: number }

// What one build adds to its builder's income, by source.
export type BuildIncome = {
    hexes: HexIncome[]
    mergeBonus: number
    cards: CardIncome[]
}

export type IncomeTrack = { income: number; incomeMarkers: number }
export type IncomeRaise = IncomeTrack & { gained: number; markersTaken: number }

// Judged on the track before the build's cubes are placed. The merge bonus is paid once however
// many railways a Merge joins.
export function buildIncome(
    map: BoardMap,
    track: readonly TrackCube[],
    cards: Readonly<Record<CardId, CardHolding>>,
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

// The face-up cards the player holds for hexes they are entering: each pays its value once.
export function cardsRedeemed(
    cards: Readonly<Record<CardId, CardHolding>>,
    playerId: string,
    hexIds: readonly HexId[],
    interests: readonly BusinessInterest[] = BUSINESS_INTERESTS
): BusinessInterest[] {
    return interests.filter((card) => {
        const holding = cards[card.id]
        return holding?.playerId === playerId && holding.faceUp && hexIds.includes(card.hexId)
    })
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
