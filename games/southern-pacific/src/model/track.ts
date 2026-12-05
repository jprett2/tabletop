import { assertExists } from '@tabletop/common'
import type { SpMap } from '../maps/map.js'
import type { LinkDefinition, RailroadId } from '../maps/types.js'
import { TRACK_CUBES_PER_RAILROAD } from './economy.js'
import type { BuiltLink } from './railroadState.js'

export const LINK_COST = 5

export type TrackState = {
    map: SpMap
    links: readonly BuiltLink[]
}

export function railroadLinkIds(state: TrackState, railroadId: RailroadId): string[] {
    return state.links
        .filter((built) => built.railroadId === railroadId)
        .map((built) => built.linkId)
}

export function linkOwner(state: TrackState, linkId: string): RailroadId | undefined {
    return state.links.find((built) => built.linkId === linkId)?.railroadId
}

export function isLinkBuilt(state: TrackState, linkId: string): boolean {
    return linkOwner(state, linkId) !== undefined
}

// The home city from setup, even with no links, and every city at either end of its links.
export function railroadReach(state: TrackState, railroadId: RailroadId): Set<string> {
    return new Set([
        state.map.home(railroadId),
        ...railroadLinkIds(state, railroadId).flatMap((linkId) => state.map.link(linkId).ends)
    ])
}

export function cubesLeft(state: TrackState, railroadId: RailroadId): number {
    return TRACK_CUBES_PER_RAILROAD - railroadLinkIds(state, railroadId).length
}

function touchesReach(state: TrackState, railroadId: RailroadId, trackLink: LinkDefinition) {
    const reach = railroadReach(state, railroadId)
    return trackLink.ends.some((end) => reach.has(end))
}

export function buildableLinks(
    state: TrackState,
    railroadId: RailroadId,
    treasury: number
): string[] {
    if (treasury < LINK_COST || cubesLeft(state, railroadId) === 0) {
        return []
    }
    return state.map.links
        .filter(
            (candidate) =>
                !isLinkBuilt(state, candidate.id) && touchesReach(state, railroadId, candidate)
        )
        .map((candidate) => candidate.id)
}

// The free first link a railroad builds right after its initial auction.
export function homeLinks(state: TrackState, railroadId: RailroadId): string[] {
    return state.map
        .linksAt(state.map.home(railroadId))
        .filter((candidate) => !isLinkBuilt(state, candidate.id))
        .map((candidate) => candidate.id)
}

export function buyableLinks(state: TrackState, railroadId: RailroadId): string[] {
    if (cubesLeft(state, railroadId) === 0) {
        return []
    }
    return state.map.links
        .filter((candidate) => {
            const owner = linkOwner(state, candidate.id)
            return (
                owner !== undefined &&
                owner !== railroadId &&
                touchesReach(state, railroadId, candidate) &&
                saleKeepsConnected(state, candidate.id)
            )
        })
        .map((candidate) => candidate.id)
}

// Whether, without this link, every other link of its owner still connects to the owner's home
// through the owner's own links.
export function saleKeepsConnected(state: TrackState, linkId: string): boolean {
    const sellerId = linkOwner(state, linkId)
    assertExists(sellerId, `Track link ${linkId} has no owner to sell it`)
    const remaining = railroadLinkIds(state, sellerId)
        .filter((candidate) => candidate !== linkId)
        .map((candidate) => state.map.link(candidate))
    const connected = new Set([state.map.home(sellerId)])
    let unvisited = remaining
    let grew = true
    while (grew) {
        const joined = unvisited.filter((trackLink) =>
            trackLink.ends.some((end) => connected.has(end))
        )
        joined.forEach((trackLink) => trackLink.ends.forEach((end) => connected.add(end)))
        unvisited = unvisited.filter((trackLink) => !joined.includes(trackLink))
        grew = joined.length > 0
    }
    return unvisited.length === 0
}
