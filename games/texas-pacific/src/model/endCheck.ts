import type { RoundManager } from '@tabletop/common'
import { railroadDefinition } from '../components/railroads.js'
import {
    RAILROADS_OUT_OF_TRACK_TO_END,
    RAILROADS_SOLD_OUT_TO_END,
    RANCHES_LEFT_TO_END,
    ROUNDS
} from '../components/rules.js'
import type { TexasPacificGameState } from './gameState.js'
import { cubesLeft, sharesSold, type BoardState } from './network.js'

export enum EndCondition {
    TrackBuilt = 'TrackBuilt',
    SharesSold = 'SharesSold',
    RanchesTaken = 'RanchesTaken',
    RoundsPlayed = 'RoundsPlayed'
}

export type EndBoard = Pick<TexasPacificGameState, 'railroads' | 'ranchesOnMap' | 'rounds'>

// Rulings, a railroad gone West and the end: it has no track left to build; a railroad merely
// out of money still has, and the T&P before it opens has all of its own.
export function railroadsOutOfTrack(board: BoardState): number {
    return board.railroads.filter((railroad) => cubesLeft(railroad) === 0).length
}

export function railroadsSoldOut(board: BoardState): number {
    return board.railroads.filter(
        (railroad) => sharesSold(railroad) === railroadDefinition(railroad.id).shares
    ).length
}

// General Dividends end each round.
export function roundsPlayed(rounds: RoundManager): number {
    return rounds.series.filter((round) => round.end !== undefined).length
}

// End of game: checked only right after General Dividends, before the next turn starts a round.
export function isEndCheckDue(rounds: RoundManager): boolean {
    const last = rounds.series.at(-1)
    return last !== undefined && last.end !== undefined
}

// End of game: the four conditions.
export function endConditions(board: EndBoard): EndCondition[] {
    const met: Record<EndCondition, boolean> = {
        [EndCondition.TrackBuilt]: railroadsOutOfTrack(board) >= RAILROADS_OUT_OF_TRACK_TO_END,
        [EndCondition.SharesSold]: railroadsSoldOut(board) >= RAILROADS_SOLD_OUT_TO_END,
        [EndCondition.RanchesTaken]: board.ranchesOnMap.length <= RANCHES_LEFT_TO_END,
        [EndCondition.RoundsPlayed]: roundsPlayed(board.rounds) >= ROUNDS
    }
    return Object.values(EndCondition).filter((condition) => met[condition])
}
