import type { HydratedSpGameState } from '@tabletop/southern-pacific'

// A seat in the final ranking, by cash, the winner first.
export type RankedSeat = { playerId: string; cash: number; place: number; winner: boolean }

/** Every seat by cash once the game is over, most first; the winner leads a tie. */
export function rankingOf(state: HydratedSpGameState): RankedSeat[] {
    const winnerId = state.result ? state.winningPlayerIds[0] : undefined
    if (!winnerId) {
        return []
    }
    const seats = state.turnManager.turnOrder.map((playerId) => ({
        playerId,
        cash: state.getPlayerState(playerId).cash
    }))
    return seats
        .toSorted(
            (a, b) =>
                b.cash - a.cash || Number(b.playerId === winnerId) - Number(a.playerId === winnerId)
        )
        .map((seat, index) => ({
            ...seat,
            place: index + 1,
            winner: seat.playerId === winnerId
        }))
}
