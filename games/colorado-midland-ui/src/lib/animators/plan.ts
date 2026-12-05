import type { GameAction } from '@tabletop/common'
import {
    coloradoBoard,
    isBuildTrack,
    isCloseMines,
    isEndRound,
    isPlaceClaim,
    isScoreMines,
    isTakeOverGroup,
    type DistrictId,
    type HexId,
    type RailroadId,
    type Track
} from '@tabletop/colorado-midland'
import type { State } from './motion.svelte.js'

// What each state change shows, read from the step's states and the action's own record: the
// session views the table draws, never the DOM.

export type CubePlace = { hexId: HexId; railroadId: RailroadId }

function cubesOf(track: Track): CubePlace[] {
    const board = coloradoBoard()
    return Object.entries(track).flatMap(([hexId, railroadIds]) =>
        board.hasHex(hexId) ? (railroadIds ?? []).map((railroadId) => ({ hexId, railroadId })) : []
    )
}

function sameCube(a: CubePlace, b: CubePlace): boolean {
    return a.hexId === b.hexId && a.railroadId === b.railroadId
}

/** The cubes a step puts on the map (a placed cube, a start cube) and takes off it (an Undo). */
export function cubeChanges(
    from: State,
    to: State
): { arriving: CubePlace[]; leaving: CubePlace[] } {
    const before = cubesOf(from.track)
    const after = cubesOf(to.track)
    return {
        arriving: after.filter((cube) => !before.some((held) => sameCube(held, cube))),
        leaving: before.filter((cube) => !after.some((held) => sameCube(held, cube)))
    }
}

/** A Big Bonus: the district hex entered and each player it paid, in Mine Track order. */
export function bigBonusOf(
    action: GameAction | undefined
): { hexId: HexId; playerIds: string[] } | undefined {
    if (!isBuildTrack(action) || !action.metadata) return undefined
    const playerIds = action.metadata.bigBonusPayees
    return playerIds.length > 0 ? { hexId: action.hexId, playerIds } : undefined
}

export type RowScore = { position: number; playerId: string; vp: number }

/** The rows a round's scoring paid, top to bottom; a mine that scored nothing does not pulse. */
export function scoringOf(action: GameAction | undefined): RowScore[] {
    if (!isScoreMines(action) || !action.metadata) return []
    return action.metadata.scores
        .filter((score) => score.vp > 0)
        .map(({ position, playerId, vp }) => ({ position, playerId, vp }))
        .toSorted((a, b) => a.position - b.position)
}

/**
 * A round's closing: the closed rows, and each mine that stays with the position it moves up to.
 * The closing's record names the closed positions; the step's earlier state the mines.
 */
export function closingOf(
    from: State,
    action: GameAction | undefined
): { closed: number[]; moves: { from: number; to: number }[] } {
    if (!isCloseMines(action) || !action.metadata) return { closed: [], moves: [] }
    const closed = action.metadata.closed.map((mine) => mine.position)
    const staying = from.mineTrack.flatMap((mine, position) =>
        mine === null || closed.includes(position) ? [] : [position]
    )
    return {
        closed: closed.toSorted((a, b) => a - b),
        moves: staying
            .map((position, index) => ({ from: position, to: index }))
            .filter((move) => move.from !== move.to)
    }
}

/** A claim placed on the Mine Track: in setup, as a refill. */
export function placedClaimOf(
    action: GameAction | undefined
): { playerId: string; districtId: DistrictId; position: number } | undefined {
    if (!isPlaceClaim(action) || !action.metadata) return undefined
    return {
        playerId: action.playerId,
        districtId: action.districtId,
        position: action.metadata.position
    }
}

/**
 * The Locomotive's move at a round's end: from the First Player to the next, and each seat's
 * place in the turn order before and after.
 */
export function locomotiveOf(
    from: State,
    to: State,
    action: GameAction | undefined
):
    | {
          fromPlayerId: string
          toPlayerId: string
          seats: { playerId: string; from: number; to: number }[]
      }
    | undefined {
    if (!isEndRound(action) || !action.metadata) return undefined
    const before = from.turnManager.turnOrder
    const after = to.turnManager.turnOrder
    const fromPlayerId = before[0]
    const toPlayerId = action.metadata.firstPlayerId
    if (fromPlayerId === undefined || fromPlayerId === toPlayerId) return undefined
    return {
        fromPlayerId,
        toPlayerId,
        seats: before.map((playerId, index) => ({
            playerId,
            from: index,
            to: after.indexOf(playerId)
        }))
    }
}

/** A colour group taken over: it folds into the railroad that took it. */
export function takeoverOf(
    action: GameAction | undefined
): { groupId: RailroadId; railroadId: RailroadId } | undefined {
    if (!isTakeOverGroup(action) || !action.metadata) return undefined
    return { groupId: action.groupId, railroadId: action.metadata.railroadId }
}

/** Each seat whose victory points the step changes. */
export function vpChanges(
    from: State,
    to: State
): { playerId: string; from: number; to: number }[] {
    return to.players.flatMap((player) => {
        const before = from.getPlayerState(player.playerId).vp
        return before === player.vp
            ? []
            : [{ playerId: player.playerId, from: before, to: player.vp }]
    })
}

/**
 * The figures a count shows on its way from one value to another, with when each shows as a
 * share of the count's time: one step a point, at most `most` steps.
 */
export function countSteps(from: number, to: number, most = 12): { value: number; at: number }[] {
    const steps = Math.min(Math.abs(to - from), most)
    return Array.from({ length: steps }, (_, index) => {
        const share = (index + 1) / steps
        return { value: Math.round(from + (to - from) * share), at: share }
    })
}
