import {
    CUBES_PER_COLOUR_GROUP,
    MAX_COLOUR_GROUPS_PER_RAILROAD,
    RAILROAD_IDS,
    type RailroadId
} from '../data/railroads.js'
import type { ColoradoMidlandGameState, StartedRailroad, Track } from '../model/gameState.js'
import { trackCount } from './track.js'

// A railroad's cubes are those of every colour group it holds, its starting cube included; at 0 it
// builds no more (rules-interpretations: A railroad out of cubes).
export function cubesLeft(track: Track, railroad: StartedRailroad): number {
    return CUBES_PER_COLOUR_GROUP * railroad.groups.length - trackCount(track, railroad.id)
}

// A railroad started from one of its colour groups, found by that group's id, never by a group it
// took over.
export function startedRailroad(
    railroads: readonly StartedRailroad[],
    railroadId: RailroadId
): StartedRailroad | undefined {
    return railroads.find((railroad) => railroad.id === railroadId)
}

// A colour group never started and never taken over.
export function unusedColourGroups(railroads: readonly StartedRailroad[]): RailroadId[] {
    return RAILROAD_IDS.filter(
        (groupId) => !railroads.some((railroad) => railroad.groups.includes(groupId))
    )
}

// What a takeover reads: the track, the started railroads and the declined takeovers.
export type TakeoverPosition = Pick<
    ColoradoMidlandGameState,
    'track' | 'railroads' | 'declinedTakeover'
>

// Large railroads: a railroad whose cubes are all on the board is offered an unused colour group at
// once, while it holds fewer than three and has not declined; declining is final
// (rules-interpretations: Takeover at once and final).
export function takeoverOffer(position: TakeoverPosition): RailroadId | undefined {
    if (unusedColourGroups(position.railroads).length === 0) {
        return undefined
    }
    return position.railroads.find(
        (railroad) =>
            cubesLeft(position.track, railroad) === 0 &&
            railroad.groups.length < MAX_COLOUR_GROUPS_PER_RAILROAD &&
            !position.declinedTakeover.includes(railroad.id)
    )?.id
}
