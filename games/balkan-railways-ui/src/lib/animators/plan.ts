import type { GameAction, Point } from '@tabletop/common'
import {
    BUSINESS_INTERESTS,
    RULE_TABLES,
    isChooseOrientExpressRoute,
    type CardId,
    type HexId,
    type HydratedBalkanRailwaysGameState,
    type Railway
} from '@tabletop/balkan-railways'
import { locomotivePlaces } from '$lib/utils/marginPanel.js'

// What each state change shows, read from the step's states and the action's own record: the
// session views the table draws, never the DOM.

type State = HydratedBalkanRailwaysGameState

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

export type Slide = { playerId: string; by: Point }

/**
 * The margin panel's locomotives that move between two states, by how far in map units: the one
 * whose player chose a new action, and any its box or its old box sets in a new place. A player
 * who went out has their locomotive leave the track instead.
 */
export function locomotiveChanges(from: State, to: State): { slides: Slide[]; leaving: string[] } {
    const before = locomotivePlaces(from)
    const after = locomotivePlaces(to)
    const slides: Slide[] = []
    const leaving: string[] = []
    for (const [playerId, was] of before) {
        const now = after.get(playerId)
        if (!now) {
            leaving.push(playerId)
        } else if (now.x !== was.x || now.y !== was.y) {
            slides.push({ playerId, by: { x: now.x - was.x, y: now.y - was.y } })
        }
    }
    return { slides, leaving }
}

/** The build limit marker's step, when the limit rises. */
export function buildLimitStep(
    from: Pick<State, 'buildLimit'>,
    to: Pick<State, 'buildLimit'>
): { from: number; to: number } | undefined {
    return to.buildLimit > from.buildLimit
        ? { from: from.buildLimit, to: to.buildLimit }
        : undefined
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
 * The Business Interests a step changes: each bought (it flips to its owner's chip) and each
 * turned face down, paid or void (it greys).
 */
export function cardChanges(
    from: Pick<State, 'cards'>,
    to: Pick<State, 'cards'>
): { bought: CardId[]; turned: CardId[] } {
    const bought: CardId[] = []
    const turned: CardId[] = []
    for (const { id } of BUSINESS_INTERESTS) {
        const before = from.cards[id]
        const after = to.cards[id]
        if (!after) continue
        if (!before) {
            bought.push(id)
        } else if (before.faceUp && !after.faceUp) {
            turned.push(id)
        }
    }
    return { bought, turned }
}

export type RouteGain = { playerId: string; railway: number; amount: number }

/**
 * The Orient Express route a step claims, its railways in order from Trieste, and each railway's
 * gain to its owner's income: the owner's whole gain shared out railway by railway, at most the
 * route's figure each, so the gains add up to what the income rose by.
 */
export function routeOf(
    to: Pick<State, 'orientExpress'>,
    action: GameAction | undefined
): { railways: Railway[]; gains: RouteGain[] } | undefined {
    const claim = to.orientExpress
    if (!isChooseOrientExpressRoute(action) || !action.metadata || !claim) {
        return undefined
    }
    const left = new Map(
        action.metadata.gains.map((gain) => [gain.playerId, gain.incomeGained] as const)
    )
    const gains = claim.route.flatMap((railway, index) => {
        const remaining = left.get(railway.playerId) ?? 0
        const amount = Math.min(remaining, RULE_TABLES.orientExpress.incomePerRailway)
        left.set(railway.playerId, remaining - amount)
        return amount > 0 ? [{ playerId: railway.playerId, railway: index, amount }] : []
    })
    return { railways: claim.route, gains }
}

/** The players a step puts out of the game. */
export function playersOut(from: Pick<State, 'out'>, to: Pick<State, 'out'>): string[] {
    return to.out.filter((playerId) => !from.out.includes(playerId))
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
