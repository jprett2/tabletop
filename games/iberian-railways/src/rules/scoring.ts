import * as Type from 'typebox'
import type { BoardMap } from '../data/boardMap.js'
import { RULE_TABLES, type AwardId } from '../data/ruleTables.js'
import type { CityAward } from '../data/hexKinds.js'
import type { TrackCube } from '../model/gameState.js'
import type { CardHoldings } from './businessInterests.js'
import { cityCounts, longestRun } from './railwayCounts.js'
import { railwaysOf } from './railways.js'

export const AwardIdSchema = Type.Union([
    Type.Literal('most-income'),
    Type.Literal('most-cash'),
    Type.Literal('longest-run'),
    Type.Literal('most-towns'),
    Type.Literal('most-minor-cities'),
    Type.Literal('most-major-cities'),
    Type.Literal('most-business-interests')
])

// A player who scored an award, and how often: once for a player award, once for each of their
// railways tied for a railway award.
export type AwardWinner = Type.Static<typeof AwardWinner>
export const AwardWinner = Type.Object({
    playerId: Type.String(),
    times: Type.Integer({ minimum: 1 })
})

// An award as scored: the winning figure (income, net cash, cubes in a run, hexes or cards) and
// its winners. Nobody scores an award whose best figure is not above zero; it then has no figure.
export type AwardResult = Type.Static<typeof AwardResult>
export const AwardResult = Type.Object({
    award: AwardIdSchema,
    victoryPoints: Type.Integer({ minimum: 1 }),
    figure: Type.Optional(Type.Integer()),
    winners: Type.Array(AwardWinner)
})

// A place in the final ranking. Players still in the game come first, by victory points; tied
// players share a rank. Removed players follow, a later removal above an earlier one.
export type RankedPlayer = Type.Static<typeof RankedPlayer>
export const RankedPlayer = Type.Object({
    playerId: Type.String(),
    victoryPoints: Type.Integer({ minimum: 0 }),
    rank: Type.Integer({ minimum: 1 }),
    out: Type.Boolean()
})

export type ScoredPlayer = {
    readonly playerId: string
    readonly cash: number
    readonly loans: number
    readonly income: number
}

export type ScoringTable = {
    // Every player, in turn order.
    readonly players: readonly ScoredPlayer[]
    readonly track: readonly TrackCube[]
    readonly cards: CardHoldings
    // Removed players, in the order they went out.
    readonly out: readonly string[]
}

export type GameScore = {
    readonly awards: AwardResult[]
    readonly victoryPoints: Record<string, number>
    readonly ranking: RankedPlayer[]
    // The players ranked first.
    readonly winningPlayerIds: string[]
}

type Figure = { readonly playerId: string; readonly value: number }

// The figures each award compares: one a player, or one a railway for the railway awards. Only
// players still in the game take part (rules-interpretations.md, Removed players at scoring).
function figuresFor(
    map: BoardMap,
    table: ScoringTable,
    players: readonly ScoredPlayer[],
    award: AwardId
): Figure[] {
    const railways = players.flatMap((player) => railwaysOf(map, table.track, player.playerId))
    const cities = (cityAward: CityAward) =>
        railways.map((railway) => ({
            playerId: railway.playerId,
            value: cityCounts(map, railway)[cityAward]
        }))
    switch (award) {
        case 'most-income':
            return players.map((player) => ({ playerId: player.playerId, value: player.income }))
        case 'most-cash':
            return players.map((player) => ({
                playerId: player.playerId,
                value: player.cash - player.loans * RULE_TABLES.cashAwardLoanPenalty
            }))
        case 'longest-run':
            return railways.map((railway) => ({
                playerId: railway.playerId,
                value: longestRun(map, railway)
            }))
        case 'most-towns':
            return cities('towns')
        case 'most-minor-cities':
            return cities('minor-cities')
        case 'most-major-cities':
            return cities('major-cities')
        case 'most-business-interests':
            return players.map((player) => ({
                playerId: player.playerId,
                value: Object.values(table.cards).filter(
                    (holding) => holding.playerId === player.playerId
                ).length
            }))
    }
}

// Every figure equal to the best scores, if the best is above zero
// (rules-interpretations.md, Awards).
function scoreAward(
    figures: readonly Figure[],
    award: AwardId,
    victoryPoints: number
): AwardResult {
    const best = Math.max(...figures.map((figure) => figure.value))
    if (figures.length === 0 || best <= 0) {
        return { award, victoryPoints, winners: [] }
    }
    const winners: AwardWinner[] = []
    for (const figure of figures) {
        if (figure.value !== best) {
            continue
        }
        const winner = winners.find((each) => each.playerId === figure.playerId)
        if (winner) {
            winner.times += 1
        } else {
            winners.push({ playerId: figure.playerId, times: 1 })
        }
    }
    return { award, victoryPoints, figure: best, winners }
}

// The seven awards, each player's victory points, and the final ranking
// (rules-interpretations.md, Awards, Winning, Removed players at scoring).
export function scoreGame(map: BoardMap, table: ScoringTable): GameScore {
    const remaining = table.players.filter((player) => !table.out.includes(player.playerId))
    const awards = RULE_TABLES.awards.map((award) =>
        scoreAward(figuresFor(map, table, remaining, award.id), award.id, award.victoryPoints)
    )
    const victoryPoints = Object.fromEntries(table.players.map((player) => [player.playerId, 0]))
    for (const award of awards) {
        for (const winner of award.winners) {
            victoryPoints[winner.playerId] += winner.times * award.victoryPoints
        }
    }

    const ranked = remaining
        .map((player) => player.playerId)
        .toSorted((a, b) => victoryPoints[b] - victoryPoints[a])
    const ranking: RankedPlayer[] = ranked.map((playerId) => ({
        playerId,
        victoryPoints: victoryPoints[playerId],
        rank: 1 + ranked.filter((other) => victoryPoints[other] > victoryPoints[playerId]).length,
        out: false
    }))
    for (const playerId of table.out.toReversed()) {
        ranking.push({ playerId, victoryPoints: 0, rank: ranking.length + 1, out: true })
    }
    return {
        awards,
        victoryPoints,
        ranking,
        winningPlayerIds: ranking.filter((place) => place.rank === 1).map((place) => place.playerId)
    }
}
