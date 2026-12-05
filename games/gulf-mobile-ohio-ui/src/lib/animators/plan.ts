import type { GameAction } from '@tabletop/common'
import {
    MachineState,
    cubeVpTotal,
    isAwardShare,
    isChooseColour,
    isDropOut,
    isEndGame,
    isPayDividends,
    isPlaceBid,
    isPlaceCube,
    type HexId,
    type RailroadColour,
    type RailroadId,
    type ShareKind,
    type Track
} from '@tabletop/gulf-mobile-ohio'
import { endRanking } from '$lib/utils/gameEnd.js'
import type { EndView } from '$lib/utils/gameEnd.js'
import type { State } from './motion.svelte.js'

// What each state change shows, read from the step's states and the action's own record (the
// session's views and the actions' metadata), never from the DOM.

export type CubePlace = { hexId: HexId; railroadId: RailroadId }

function cubesOf(state: State, track: Track): CubePlace[] {
    const board = state.board
    return Object.entries(track).flatMap(([hexId, railroadIds]) =>
        board.hasHex(hexId) ? (railroadIds ?? []).map((railroadId) => ({ hexId, railroadId })) : []
    )
}

function sameCube(a: CubePlace, b: CubePlace): boolean {
    return a.hexId === b.hexId && a.railroadId === b.railroadId
}

/** The cubes a step puts on the map (a placed cube) and takes off it (an Undo). */
export function cubeChanges(
    from: State,
    to: State
): { arriving: CubePlace[]; leaving: CubePlace[] } {
    const before = cubesOf(from, from.track)
    const after = cubesOf(to, to.track)
    return {
        arriving: after.filter((cube) => !before.some((held) => sameCube(held, cube))),
        leaving: before.filter((cube) => !after.some((held) => sameCube(held, cube)))
    }
}

/**
 * A placed cube: its hex and railroad, the player who placed it, the victory points it scored
 * and the railroads it made available.
 */
export type PlacedCube = CubePlace & {
    playerId: string
    vp: number
    madeAvailable: RailroadId[]
}

export function placedCubeOf(action: GameAction | undefined): PlacedCube | undefined {
    if (!isPlaceCube(action) || !action.metadata) return undefined
    return {
        hexId: action.hexId,
        railroadId: action.metadata.railroadId,
        playerId: action.playerId,
        vp: cubeVpTotal(action.metadata.vp),
        madeAvailable: [...action.metadata.madeAvailable]
    }
}

/** A charter's colour chosen (by the President, or by the table when there was no tie). */
export function colourChosenOf(
    from: State,
    to: State,
    action: GameAction | undefined
): { railroadId: RailroadId; colour: RailroadColour } | undefined {
    if (!isChooseColour(action)) return undefined
    const railroadId = from.building?.railroadId
    if (railroadId === undefined) return undefined
    const railroad = to.railroads[railroadId]
    return railroad?.status === 'chartered' ? { railroadId, colour: railroad.colour } : undefined
}

/** The seat to bid in an auction still open after the step; none once it has closed. */
function nextBidderOf(to: State): string | undefined {
    if (to.machineState !== MachineState.Bidding || !to.auction) return undefined
    return to.bidding().currentBidderId
}

/**
 * A bid: the seat and its bid, the figure its token counts up from (the highest bid before it,
 * or nothing), the seats whose cash could not beat it, and the seat to bid next.
 */
export type BidMotion = {
    playerId: string
    from: number
    amount: number
    out: string[]
    nextBidderId: string | undefined
}

export function bidOf(
    from: State,
    to: State,
    action: GameAction | undefined
): BidMotion | undefined {
    if (!isPlaceBid(action) || !from.auction) return undefined
    const bids = from.auction.bidding.participants.flatMap((participant) =>
        participant.bid === undefined ? [] : [participant.bid]
    )
    return {
        playerId: action.playerId,
        from: bids.length > 0 ? Math.max(...bids) : 0,
        amount: action.amount,
        out: [...(action.metadata?.withdrawnPlayerIds ?? [])],
        nextBidderId: nextBidderOf(to)
    }
}

/** A seat dropping out, and the seat to bid next while the auction stays open. */
export function droppedOf(
    to: State,
    action: GameAction | undefined
): { playerId: string; nextBidderId: string | undefined } | undefined {
    if (!isDropOut(action)) return undefined
    return { playerId: action.playerId, nextBidderId: nextBidderOf(to) }
}

/** A won auction: the share, its railroad, its price and the player who won it. */
export function wonShareOf(
    action: GameAction | undefined
): { playerId: string; railroadId: RailroadId; share: ShareKind; price: number } | undefined {
    if (!isAwardShare(action) || !action.metadata) return undefined
    const { railroadId, share, price } = action.metadata
    return { playerId: action.playerId, railroadId, share, price }
}

/** The Charters a step flips from "$5" to "$3". */
export function charterFlipsOf(from: State, to: State): RailroadId[] {
    return to.board.railroads.flatMap((railroad) =>
        to.shares[railroad.id]?.charterFlipped && !from.shares[railroad.id]?.charterFlipped
            ? [railroad.id]
            : []
    )
}

/** The sale marker's move, if the step moves it: on a space, or back to Start. */
export function saleMarkerOf(from: State, to: State): { from: number; to: number } | undefined {
    return from.saleMarker === to.saleMarker
        ? undefined
        : { from: from.saleMarker, to: to.saleMarker }
}

/** The dividends a step pays, in turn order; a seat paid nothing has no figure. */
export function dividendsOf(
    from: State,
    action: GameAction | undefined
): { playerId: string; amount: number }[] {
    if (!isPayDividends(action) || !action.metadata) return []
    const payouts = action.metadata.payouts
    return from.turnManager.turnOrder.flatMap((playerId) => {
        const amount = payouts[playerId] ?? 0
        return amount > 0 ? [{ playerId, amount }] : []
    })
}

/** The end of the game, from its record: winners, last turn and every player ranked. */
export function endOf(action: GameAction | undefined): EndView | undefined {
    if (!isEndGame(action) || !action.metadata) return undefined
    const { winningPlayerIds, turn, vp } = action.metadata
    return {
        winnerIds: [...winningPlayerIds],
        turn,
        ranking: endRanking(vp, winningPlayerIds)
    }
}

/**
 * The ranks sliding into order: each player's tile from the place it would hold in turn order
 * (the order the end records them in) to its place by final VP.
 */
export function rankSlides(
    end: EndView,
    action: GameAction | undefined
): { playerId: string; fromSlot: number; toSlot: number }[] {
    if (!isEndGame(action) || !action.metadata) return []
    const turnOrder = action.metadata.vp.map((entry) => entry.playerId)
    return end.ranking.map((row, toSlot) => ({
        playerId: row.playerId,
        fromSlot: turnOrder.indexOf(row.playerId),
        toSlot
    }))
}

export type FigureChange = { playerId: string; from: number; to: number }

/** Every player whose VP the step changes. */
export function vpChanges(from: State, to: State): FigureChange[] {
    return to.players.flatMap((player) => {
        const before = from.players.find((held) => held.playerId === player.playerId)?.vp
        return before === undefined || before === player.vp
            ? []
            : [{ playerId: player.playerId, from: before, to: player.vp }]
    })
}

/** Every player whose cash the step changes. */
export function cashChanges(from: State, to: State): FigureChange[] {
    return to.players.flatMap((player) => {
        const before = from.players.find((held) => held.playerId === player.playerId)?.cash
        return before === undefined || before === player.cash
            ? []
            : [{ playerId: player.playerId, from: before, to: player.cash }]
    })
}

/**
 * A figure counting from one value to another: at most `most` evenly spaced ticks, each with the
 * fraction of the count's time it shows at, the last on the value itself.
 */
export function countSteps(from: number, to: number, most = 12): { value: number; at: number }[] {
    const distance = Math.abs(to - from)
    if (distance === 0) return []
    const ticks = Math.min(distance, most)
    return Array.from({ length: ticks }, (_, index) => {
        const done = (index + 1) / ticks
        return { value: Math.round(from + (to - from) * done), at: done }
    })
}
