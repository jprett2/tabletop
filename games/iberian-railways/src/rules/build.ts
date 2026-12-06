import { ActionSpace, type BuildAction } from '../data/actionSpaces.js'
import { IBERIAN_MAP } from '../data/iberianMap.js'
import type { BoardMap } from '../data/boardMap.js'
import type { HexId } from '../data/hexes.js'
import { RULE_TABLES } from '../data/ruleTables.js'
import type { HydratedIberianRailwaysGameState, Railway, TrackCube } from '../model/gameState.js'
import { paymentLoans } from './money.js'
import { buildPrice } from './price.js'
import { connectedGroups, hasCubeIn, railwaysOf, roomRefusal } from './railways.js'

// The build test's clauses in order; the first that fails is the reason.
export type BuildRefusal =
    | 'insolvent'
    | 'no-cubes'
    | 'empty-supply'
    | 'over-build-limit'
    | 'unknown-hex'
    | 'player-in-hex'
    | 'madrid-inner'
    | 'hex-at-capacity'
    | 'madrid-taken'
    | 'not-connected'
    | 'joins-other-railway'
    | 'no-join'
    | 'no-new-urban'
    | 'over-loan-limit'

export type BuildVerdict =
    | { legal: true; price: number; loansNeeded: number; cubesBuilt: number }
    | { legal: false; reason: BuildRefusal }

// What the build test reads: the board, the cubes on it, the build limit, and the builder's
// supply and money.
export type BuildSituation = {
    readonly map: BoardMap
    readonly track: readonly TrackCube[]
    readonly buildLimit: number
    readonly playerId: string
    readonly supply: number
    readonly cash: number
    readonly loans: number
}

export function buildSituation(
    state: HydratedIberianRailwaysGameState,
    playerId: string,
    map: BoardMap = IBERIAN_MAP
): BuildSituation {
    const player = state.getPlayerState(playerId)
    return {
        map,
        track: state.track,
        buildLimit: state.buildLimit,
        playerId,
        supply: state.supplyOf(playerId),
        cash: player.cash,
        loans: player.loans
    }
}

// The build test on a whole staged set for the chosen action: the builder, the count, each hex,
// the shape the action needs, then the money.
export function judgeBuild(
    situation: BuildSituation,
    action: BuildAction,
    hexIds: readonly HexId[]
): BuildVerdict {
    const refusal =
        builderRefusal(situation) ??
        countRefusal(situation, hexIds.length) ??
        firstHexRefusal(situation, hexIds) ??
        shapeRefusal(situation, action, hexIds)
    if (refusal) {
        return { legal: false, reason: refusal }
    }
    const price = buildPrice(situation.map, situation.track, hexIds)
    const loans = paymentLoans(situation.cash, situation.loans, price)
    if (loans === undefined) {
        return { legal: false, reason: 'over-loan-limit' }
    }
    return { legal: true, price, loansNeeded: loans, cubesBuilt: hexIds.length }
}

// The action a staged set's shape matches: a Start touches none of the player's railways, an
// Expand one and a Merge two or more.
export function classifyBuild(situation: BuildSituation, hexIds: readonly HexId[]): BuildAction {
    const touched = railwaysTouched(situation, hexIds).length
    if (touched === 0) {
        return ActionSpace.Start
    }
    return touched === 1 ? ActionSpace.Expand : ActionSpace.Merge
}

// Whether one more cube may join a partly staged build: the builder, the count and the hex as
// the build test has them, each staged cube next to a cube staged before it or to the railways
// the action builds on, and the money for the larger set. A Start's urban hexes and an Expand's
// new urban hex are judged on the whole set.
export function nextHexRefusal(
    situation: BuildSituation,
    action: BuildAction,
    staged: readonly HexId[],
    hexId: HexId
): BuildRefusal | undefined {
    const hexIds = [...staged, hexId]
    const refusal =
        builderRefusal(situation) ??
        countRefusal(situation, hexIds.length) ??
        firstHexRefusal(situation, hexIds) ??
        nextShapeRefusal(situation, action, staged, hexId)
    if (refusal) {
        return refusal
    }
    const price = buildPrice(situation.map, situation.track, hexIds)
    return paymentLoans(situation.cash, situation.loans, price) === undefined
        ? 'over-loan-limit'
        : undefined
}

// Every hex that may join the staged build next, in reading order.
export function legalNextHexes(
    situation: BuildSituation,
    action: BuildAction,
    staged: readonly HexId[]
): HexId[] {
    return situation.map.hexes
        .map((hex) => hex.id)
        .filter((hexId) => nextHexRefusal(situation, action, staged, hexId) === undefined)
}

function builderRefusal(situation: BuildSituation): BuildRefusal | undefined {
    return situation.loans >= RULE_TABLES.maxLoans ? 'insolvent' : undefined
}

function countRefusal(situation: BuildSituation, count: number): BuildRefusal | undefined {
    if (count === 0) {
        return 'no-cubes'
    }
    if (count > situation.supply) {
        return 'empty-supply'
    }
    return count > situation.buildLimit ? 'over-build-limit' : undefined
}

function firstHexRefusal(
    situation: BuildSituation,
    hexIds: readonly HexId[]
): BuildRefusal | undefined {
    for (const [index, hexId] of hexIds.entries()) {
        const refusal = hexRefusal(situation, hexId, hexIds.slice(0, index))
        if (refusal) {
            return refusal
        }
    }
    return undefined
}

// The clauses about one hex of the set, in order.
function hexRefusal(
    situation: BuildSituation,
    hexId: HexId,
    stagedBefore: readonly HexId[]
): BuildRefusal | undefined {
    const { map, track, playerId } = situation
    if (!map.hasHex(hexId)) {
        return 'unknown-hex'
    }
    if (stagedBefore.includes(hexId)) {
        return 'player-in-hex'
    }
    const rule = map.rule(hexId)
    // Inner Madrid is the only hex that holds no cube.
    if (rule.capacity === 0) {
        return 'madrid-inner'
    }
    const room = roomRefusal(map, track, playerId, hexId)
    if (room) {
        return room
    }
    // One outer Madrid hex per player, counting those staged before this one.
    const kind = map.kind(hexId)
    const holdsKind =
        rule.onePerPlayer &&
        map
            .hexesOfKind(kind)
            .some((other) => hasCubeIn(track, other, playerId) || stagedBefore.includes(other))
    return holdsKind ? 'madrid-taken' : undefined
}

// The shape each action needs from the whole set.
function shapeRefusal(
    situation: BuildSituation,
    action: BuildAction,
    hexIds: readonly HexId[]
): BuildRefusal | undefined {
    const { map } = situation
    switch (action) {
        case ActionSpace.Start: {
            if (connectedGroups(map, hexIds).length !== 1) {
                return 'not-connected'
            }
            if (railwaysTouched(situation, hexIds).length > 0) {
                return 'joins-other-railway'
            }
            return urbanCount(map, hexIds) < RULE_TABLES.startUrbanHexes
                ? 'no-new-urban'
                : undefined
        }
        case ActionSpace.Expand: {
            const touched = railwaysTouched(situation, hexIds)
            if (touched.length === 0) {
                return 'not-connected'
            }
            if (touched.length > 1) {
                return 'joins-other-railway'
            }
            if (!joinsUp(map, hexIds, touched)) {
                return 'not-connected'
            }
            return urbanCount(map, hexIds) < RULE_TABLES.expandUrbanHexes
                ? 'no-new-urban'
                : undefined
        }
        case ActionSpace.Merge: {
            const touched = railwaysTouched(situation, hexIds)
            if (touched.length < RULE_TABLES.mergeRailways) {
                return 'no-join'
            }
            return joinsUp(map, hexIds, touched) ? undefined : 'not-connected'
        }
    }
}

// The shape clauses one more cube can already fail.
function nextShapeRefusal(
    situation: BuildSituation,
    action: BuildAction,
    staged: readonly HexId[],
    hexId: HexId
): BuildRefusal | undefined {
    const { map } = situation
    const touchesStaged = staged.some((stagedHexId) => map.areAdjacent(stagedHexId, hexId))
    const touchesOwn = railwaysTouched(situation, [hexId]).length > 0
    switch (action) {
        case ActionSpace.Start: {
            if (staged.length > 0 && !touchesStaged) {
                return 'not-connected'
            }
            return touchesOwn ? 'joins-other-railway' : undefined
        }
        case ActionSpace.Expand: {
            if (!touchesStaged && !touchesOwn) {
                return 'not-connected'
            }
            return railwaysTouched(situation, [...staged, hexId]).length > 1
                ? 'joins-other-railway'
                : undefined
        }
        case ActionSpace.Merge:
            return touchesStaged || touchesOwn ? undefined : 'not-connected'
    }
}

// The player's railways with a cube next to one of the hexes.
function railwaysTouched(situation: BuildSituation, hexIds: readonly HexId[]): Railway[] {
    const { map, track, playerId } = situation
    return railwaysOf(map, track, playerId).filter((railway) =>
        railway.hexIds.some((railwayHexId) =>
            hexIds.some((hexId) => map.areAdjacent(railwayHexId, hexId))
        )
    )
}

// Whether the new cubes and the railways they touch form one connected whole.
function joinsUp(map: BoardMap, hexIds: readonly HexId[], railways: readonly Railway[]): boolean {
    return (
        connectedGroups(map, [...hexIds, ...railways.flatMap((railway) => railway.hexIds)])
            .length === 1
    )
}

function urbanCount(map: BoardMap, hexIds: readonly HexId[]): number {
    return hexIds.filter((hexId) => map.isUrban(hexId)).length
}
