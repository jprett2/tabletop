import {
    Tiebreak,
    certificatesHeld,
    roundsPlayed,
    standing,
    type HydratedTexasPacificGameState
} from '@tabletop/texas-pacific'

export type Rank = { playerId: string; cash: number; place: number; winner: boolean }

export type EndView = {
    // The round the game ended after.
    round: number
    winnerIds: string[]
    decidedBy: Tiebreak
    // Every player, best first; players tied all the way share a place, in seat order.
    ranked: Rank[]
}

// The end panel's figures: the standing the engine settles the winner by, every player ranked
// in its order, and the round the game ended after.
export function endView(state: HydratedTexasPacificGameState): EndView {
    const { winnerIds, decidedBy } = standing(state)
    const measured = state.players.map((player) => {
        return {
            playerId: player.playerId,
            cash: player.cash,
            certificates: certificatesHeld(state, player.playerId),
            ranches: player.ranches
        }
    })
    type Measured = (typeof measured)[number]
    const ahead = (a: Measured, b: Measured) =>
        b.cash - a.cash || a.certificates - b.certificates || b.ranches - a.ranches
    const ranked = measured.toSorted(ahead).map((entry) => ({
        playerId: entry.playerId,
        cash: entry.cash,
        place: 1 + measured.filter((other) => ahead(other, entry) < 0).length,
        winner: winnerIds.includes(entry.playerId)
    }))
    return { round: roundsPlayed(state.rounds), winnerIds, decidedBy, ranked }
}

// "Dana wins", "Rhys and Imre share the win", "Rhys, Ann and Tovah share the win".
export function endTitle(view: EndView, nameOf: (playerId: string) => string): string {
    const names = view.winnerIds.map(nameOf)
    if (names.length === 1) {
        return `${names[0]} wins`
    }
    return `${names.slice(0, -1).join(', ')} and ${names.at(-1)} share the win`
}

const SETTLED_BY: Record<Tiebreak, string | undefined> = {
    [Tiebreak.Cash]: undefined,
    [Tiebreak.FewestCertificates]: 'fewer shares',
    [Tiebreak.MostRanches]: 'more ranches',
    [Tiebreak.Shared]: 'same shares and ranches'
}

// One line, only when the winners' cash was tied: "Tied at $71: fewer shares".
export function tiebreakLine(view: EndView): string | undefined {
    const settled = SETTLED_BY[view.decidedBy]
    const top = view.ranked[0]
    return settled && top ? `Tied at $${top.cash}: ${settled}` : undefined
}
