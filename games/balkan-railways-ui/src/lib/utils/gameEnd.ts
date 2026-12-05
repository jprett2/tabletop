import type { AwardResult, EndGameMetadata } from '@tabletop/balkan-railways'
import { AWARD_LABEL, money } from './wording.js'

// A place in the end panel's ranking, in the engine's order: it is never ranked again here.
export type EndPlace = {
    playerId: string
    rank: number
    victoryPoints: number
    winner: boolean
    out: boolean
}

export function endRanking(end: EndGameMetadata): EndPlace[] {
    return end.ranking.map((place) => ({
        playerId: place.playerId,
        rank: place.rank,
        victoryPoints: place.victoryPoints,
        winner: end.winningPlayerIds.includes(place.playerId),
        out: place.out
    }))
}

export type AwardWinnerView = { playerId: string; times: number }

// An award as the panel shows it: name, points, the winning figure and the winners.
export type AwardLine = {
    award: AwardResult['award']
    label: string
    points: string
    figure: string | undefined
    winners: AwardWinnerView[]
}

// The winning figure as a figure: money for income and net cash, hexes for the longest run, a
// count for the rest. An award nobody scored has none.
export function awardFigure(award: AwardResult): string | undefined {
    if (award.figure === undefined) {
        return undefined
    }
    switch (award.award) {
        case 'most-income':
        case 'most-cash':
            return money(award.figure)
        case 'longest-run':
            return `${award.figure} hexes`
        default:
            return String(award.figure)
    }
}

export function awardLines(end: EndGameMetadata): AwardLine[] {
    return end.awards.map((award) => ({
        award: award.award,
        label: AWARD_LABEL[award.award],
        points: `${award.victoryPoints} VP`,
        figure: awardFigure(award),
        winners: award.winners.map(({ playerId, times }) => ({ playerId, times }))
    }))
}
