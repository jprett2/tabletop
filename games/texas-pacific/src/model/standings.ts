import type { TexasPacificGameState } from './gameState.js'
import { sharesHeld } from './network.js'
import type { TexasPacificPlayerState } from './playerState.js'

// What decided the winner: the most cash alone, or the tiebreak that settled a tie on it.
export enum Tiebreak {
    Cash = 'Cash',
    FewestCertificates = 'FewestCertificates',
    MostRanches = 'MostRanches',
    Shared = 'Shared'
}

export type Standing = {
    winnerIds: string[]
    decidedBy: Tiebreak
}

type StandingsBoard = Pick<TexasPacificGameState, 'players' | 'railroads'>

type Measure = (player: TexasPacificPlayerState) => number

export function certificatesHeld(board: StandingsBoard, playerId: string): number {
    return board.railroads.reduce((held, railroad) => held + sharesHeld(railroad, playerId), 0)
}

function best(players: TexasPacificPlayerState[], measure: Measure): TexasPacificPlayerState[] {
    const top = Math.max(...players.map(measure))
    return players.filter((player) => measure(player) === top)
}

// End of game (rulings: winner and ties): the most cash wins; a tie goes to the fewest
// certificates held, then to the most Ranch markers; players still tied share the win.
export function standing(board: StandingsBoard): Standing {
    const steps: [Tiebreak, Measure][] = [
        [Tiebreak.Cash, (player) => player.cash],
        [Tiebreak.FewestCertificates, (player) => -certificatesHeld(board, player.playerId)],
        [Tiebreak.MostRanches, (player) => player.ranches]
    ]
    let tied = board.players
    for (const [decidedBy, measure] of steps) {
        tied = best(tied, measure)
        if (tied.length === 1) {
            return { winnerIds: tied.map((player) => player.playerId), decidedBy }
        }
    }
    return { winnerIds: tied.map((player) => player.playerId), decidedBy: Tiebreak.Shared }
}
