import type { BoardMap } from '../data/boardMap.js'
import type { HexKind } from '../data/hexKinds.js'
import { RULE_TABLES } from '../data/ruleTables.js'
import type { Railway, RailwayRef, TrackCube } from '../model/gameState.js'
import { railwaysOf } from './railways.js'

// The route's clauses in order; the first that fails is the reason.
export type RouteRefusal =
    | 'no-railways'
    | 'repeats-railway'
    | 'not-from-trieste'
    | 'not-to-istanbul'
    | 'railways-do-not-meet'

export type RoutePayout = { playerId: string; railways: number; amount: number }

const ROUTE_FROM: HexKind = 'trieste'
const ROUTE_TO: HexKind = 'istanbul-approach'

// Every player's railways: a route may run over anyone's.
export function allRailways(map: BoardMap, track: readonly TrackCube[]): Railway[] {
    const playerIds = [...new Set(track.map((cube) => cube.playerId))]
    return playerIds.flatMap((playerId) => railwaysOf(map, track, playerId))
}

// The player's railway holding a cube in the hex, if any.
export function railwayAt(
    map: BoardMap,
    track: readonly TrackCube[],
    { playerId, hexId }: RailwayRef
): Railway | undefined {
    return railwaysOf(map, track, playerId).find((railway) => railway.hexIds.includes(hexId))
}

// Two railways meet only where both hold a cube in one hex; cubes of different colours in
// adjacent hexes do not join.
export function railwaysMeet(first: Railway, second: Railway): boolean {
    return first.hexIds.some((hexId) => second.hexIds.includes(hexId))
}

// Whether some chain of railways, each meeting the next, runs from Trieste to an Approach.
export function routeExists(map: BoardMap, track: readonly TrackCube[]): boolean {
    const railways = allRailways(map, track)
    const reached = railways.filter((railway) => reaches(map, railway, ROUTE_FROM))
    for (let index = 0; index < reached.length; index++) {
        const railway = reached[index]
        if (reaches(map, railway, ROUTE_TO)) {
            return true
        }
        reached.push(
            ...railways.filter((other) => !reached.includes(other) && railwaysMeet(railway, other))
        )
    }
    return false
}

// An ordered chain of distinct railways from Trieste to an Approach, each meeting the next. Any
// such chain is a route, the shortest or not.
export function routeRefusal(map: BoardMap, route: readonly Railway[]): RouteRefusal | undefined {
    const first = route.at(0)
    const last = route.at(-1)
    if (!first || !last) {
        return 'no-railways'
    }
    if (new Set(route.map(railwayKey)).size !== route.length) {
        return 'repeats-railway'
    }
    if (!reaches(map, first, ROUTE_FROM)) {
        return 'not-from-trieste'
    }
    if (!reaches(map, last, ROUTE_TO)) {
        return 'not-to-istanbul'
    }
    const meets = route.every(
        (railway, index) => index === 0 || railwaysMeet(route[index - 1], railway)
    )
    return meets ? undefined : 'railways-do-not-meet'
}

// Each owner gains a fixed income per railway of theirs on the route, listed by first railway.
export function routePayout(route: readonly Railway[]): RoutePayout[] {
    const owners = [...new Set(route.map((railway) => railway.playerId))]
    return owners.map((playerId) => {
        const railways = route.filter((railway) => railway.playerId === playerId).length
        return {
            playerId,
            railways,
            amount: railways * RULE_TABLES.orientExpress.incomePerRailway
        }
    })
}

// The railways that may come next in a route being picked from Trieste: with nothing picked,
// those in Trieste; then those meeting the last pick. Each must still reach an Approach through
// railways not yet picked. Once the last pick reaches an Approach the route is whole.
export function routeContinuations(
    map: BoardMap,
    track: readonly TrackCube[],
    picked: readonly Railway[]
): Railway[] {
    const last = picked.at(-1)
    if (last && reaches(map, last, ROUTE_TO)) {
        return []
    }
    const railways = allRailways(map, track)
    const unpicked = railways.filter(
        (railway) => !picked.some((pick) => railwayKey(pick) === railwayKey(railway))
    )
    return unpicked.filter(
        (railway) =>
            (last ? railwaysMeet(last, railway) : reaches(map, railway, ROUTE_FROM)) &&
            reachesApproachWithin(map, railway, unpicked)
    )
}

function reachesApproachWithin(map: BoardMap, start: Railway, open: readonly Railway[]): boolean {
    const reached = [start]
    for (let index = 0; index < reached.length; index++) {
        const railway = reached[index]
        if (reaches(map, railway, ROUTE_TO)) {
            return true
        }
        reached.push(
            ...open.filter((other) => !reached.includes(other) && railwaysMeet(railway, other))
        )
    }
    return false
}

function reaches(map: BoardMap, railway: Railway, kind: HexKind): boolean {
    return railway.hexIds.some((hexId) => map.kind(hexId) === kind)
}

// A player's railways hold disjoint hexes, so the owner and first hex name one railway.
function railwayKey(railway: Railway): string {
    return `${railway.playerId}|${railway.hexIds[0]}`
}
