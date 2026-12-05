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

// The end of the game as the end panel draws it: its winners, last turn and ranking.
export type EndView = { winnerIds: string[]; turn: number; ranking: RankedPlayer[] }

// What the end panel shows: the platform's own ending for a game its players called; else every
// player ranked from the end's record; else, were that record ever missing, the winner line from
// the game's result.
export type EndPanel =
    { kind: 'called' } | { kind: 'ranking'; end: EndView } | { kind: 'winner'; winnerIds: string[] }

export function endPanelOf({
    called,
    end,
    winnerIds
}: {
    called: boolean
    end: EndView | undefined
    winnerIds: readonly string[]
}): EndPanel {
    if (called) return { kind: 'called' }
    if (end) return { kind: 'ranking', end }
    return { kind: 'winner', winnerIds: [...winnerIds] }
}
