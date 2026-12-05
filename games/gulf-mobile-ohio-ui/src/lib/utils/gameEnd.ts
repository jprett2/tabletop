import type { PlayerVp } from '@tabletop/gulf-mobile-ohio'

// A player's tile on the end panel: their final VP, their place (players on the same VP share
// one, and the next place counts them all) and whether they won.
export type RankedPlayer = { playerId: string; vp: number; place: number; winner: boolean }

// Every player ranked by final VP, highest first; players on the same VP keep turn order, the
// order the end records them in.
export function endRanking(vp: readonly PlayerVp[], winnerIds: readonly string[]): RankedPlayer[] {
    const sorted = vp
        .map((entry, index) => ({ ...entry, index }))
        .sort((a, b) => b.vp - a.vp || a.index - b.index)
    return sorted.map((entry) => ({
        playerId: entry.playerId,
        vp: entry.vp,
        place: 1 + sorted.filter((other) => other.vp > entry.vp).length,
        winner: winnerIds.includes(entry.playerId)
    }))
}
