import type { BoardMap } from '../data/boardMap.js'
import { inReadingOrder, type HexId } from '../data/hexes.js'
import type { Railway, TrackCube } from '../model/gameState.js'

export type RoomRefusal = 'player-in-hex' | 'hex-at-capacity'

// The cubes in a hex, first arrival first.
export function cubesIn(track: readonly TrackCube[], hexId: HexId): TrackCube[] {
    return track.filter((cube) => cube.hexId === hexId).sort((a, b) => a.order - b.order)
}

export function hasCubeIn(track: readonly TrackCube[], hexId: HexId, playerId: string): boolean {
    return track.some((cube) => cube.hexId === hexId && cube.playerId === playerId)
}

export function playerHexIds(track: readonly TrackCube[], playerId: string): HexId[] {
    return track.filter((cube) => cube.playerId === playerId).map((cube) => cube.hexId)
}

// 1 for the hex's first railway, 2 for the second and so on; undefined if the player has no cube
// there.
export function arrivalRank(
    track: readonly TrackCube[],
    hexId: HexId,
    playerId: string
): number | undefined {
    const index = cubesIn(track, hexId).findIndex((cube) => cube.playerId === playerId)
    return index < 0 ? undefined : index + 1
}

// The groups of hexes joined through each other by shared sides, each in reading order, listed
// by their first hex.
export function connectedGroups(map: BoardMap, hexIds: Iterable<HexId>): HexId[][] {
    const remaining = new Set(hexIds)
    const groups: HexId[][] = []
    for (const start of inReadingOrder(remaining)) {
        if (!remaining.delete(start)) {
            continue
        }
        const group = [start]
        for (let index = 0; index < group.length; index++) {
            for (const adjacent of map.adjacentHexIds(group[index])) {
                if (remaining.delete(adjacent)) {
                    group.push(adjacent)
                }
            }
        }
        groups.push(inReadingOrder(group))
    }
    return groups
}

// A player's railways: their cubes joined through their own cubes in adjacent hexes. Another
// player's cube neither joins nor parts them.
export function railwaysOf(
    map: BoardMap,
    track: readonly TrackCube[],
    playerId: string
): Railway[] {
    return connectedGroups(map, playerHexIds(track, playerId)).map((hexIds) => ({
        playerId,
        hexIds
    }))
}

export function hasRoomIn(map: BoardMap, track: readonly TrackCube[], hexId: HexId): boolean {
    const { capacity } = map.rule(hexId)
    return capacity === 'unlimited' || cubesIn(track, hexId).length < capacity
}

// Whether the player's cube fits the hex: one cube per player, and the kind's cube limit.
export function roomRefusal(
    map: BoardMap,
    track: readonly TrackCube[],
    playerId: string,
    hexId: HexId
): RoomRefusal | undefined {
    if (hasCubeIn(track, hexId, playerId)) {
        return 'player-in-hex'
    }
    return hasRoomIn(map, track, hexId) ? undefined : 'hex-at-capacity'
}

// The urban hexes holding the player's cube, in reading order.
export function urbanHexesReached(
    map: BoardMap,
    track: readonly TrackCube[],
    playerId: string
): HexId[] {
    return inReadingOrder(playerHexIds(track, playerId).filter((hexId) => map.isUrban(hexId)))
}
