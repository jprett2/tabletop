import type { HexId, HydratedIberianRailwaysGameState } from '@tabletop/iberian-railways'

// What each state change shows, read from the step's states: the cubes placed and the figures
// that rise, never the DOM.

type State = HydratedIberianRailwaysGameState

export type CubePlace = { hexId: HexId; playerId: string }

function sameCube(a: CubePlace, b: CubePlace): boolean {
    return a.hexId === b.hexId && a.playerId === b.playerId
}

/**
 * The cubes a step puts on the map, in the order they were placed, and those it takes off (an
 * Undo).
 */
export function cubeChanges(
    from: Pick<State, 'track'>,
    to: Pick<State, 'track'>
): { arriving: CubePlace[]; leaving: CubePlace[] } {
    const place = ({ hexId, playerId }: CubePlace) => ({ hexId, playerId })
    return {
        arriving: to.track
            .filter((cube) => !from.track.some((held) => sameCube(held, cube)))
            .toSorted((a, b) => a.order - b.order)
            .map(place),
        leaving: from.track
            .filter((cube) => !to.track.some((held) => sameCube(held, cube)))
            .map(place)
    }
}

export type FigureChange = { playerId: string; from: number; to: number }

function risen(from: State, to: State, read: (state: State, playerId: string) => number) {
    return to.players.flatMap((player) => {
        const before = read(from, player.playerId)
        const after = read(to, player.playerId)
        return after > before ? [{ playerId: player.playerId, from: before, to: after }] : []
    })
}

/** Each player whose income rises in the step. */
export function incomeChanges(from: State, to: State): FigureChange[] {
    return risen(from, to, (state, playerId) => state.getPlayerState(playerId).income)
}

/** Each player who takes loans in the step; a loan paid off or forgiven shows with the state. */
export function loanChanges(from: State, to: State): FigureChange[] {
    return risen(from, to, (state, playerId) => state.getPlayerState(playerId).loans)
}

/**
 * The figures a count shows on its way from one value to another, with when each shows as a
 * share of the count's time: one step a unit, at most `most` steps.
 */
export function countSteps(from: number, to: number, most = 12): { value: number; at: number }[] {
    const steps = Math.min(Math.abs(to - from), most)
    return Array.from({ length: steps }, (_, index) => {
        const share = (index + 1) / steps
        return { value: Math.round(from + (to - from) * share), at: share }
    })
}
