import {
    CHARTER_DIVIDEND,
    FLIPPED_CHARTER_DIVIDEND,
    type HydratedGulfMobileOhioGameState,
    type RailroadColour,
    type RailroadId
} from '@tabletop/gulf-mobile-ohio'

export type RailroadCardStatus = 'chartered' | 'available' | 'unavailable'

// One railroad's card: its band (in its colour once chartered), the holders of its Charter and
// Common shares (none while unsold), the Charter's dividend side, and the line under them: the
// home city, "All sold", or the start cities. A card the player may pick takes a gold edge; the
// railroad in play, an ink one.
export type RailroadCardView = {
    railroadId: RailroadId
    abbreviation: string
    status: RailroadCardStatus
    colour: RailroadColour | undefined
    charterHolderId: string | undefined
    commonHolderId: string | undefined
    // The Charter's side, "$5" or "$3"; none for a railroad not yet available.
    dividend: number | undefined
    place: string
    plusOne: boolean
    pickable: boolean
    inPlay: boolean
}

export type RailroadCardMarks = {
    pickableIds?: readonly RailroadId[]
    inPlayId?: RailroadId
}

export const ALL_SOLD = 'All sold'

// Every railroad of the map, in the map's order, so the cards never move as the state changes.
export function railroadCards(
    state: Pick<HydratedGulfMobileOhioGameState, 'board' | 'railroads' | 'shares'>,
    { pickableIds = [], inPlayId }: RailroadCardMarks = {}
): RailroadCardView[] {
    const board = state.board
    return board.railroads.map((railroad) => {
        const railroadState = state.railroads[railroad.id]
        const shares = state.shares[railroad.id]
        const startCities = railroad.startCityIds
            .map((cityId) => board.city(cityId).name)
            .join(' · ')
        const status: RailroadCardStatus = railroadState?.status ?? 'unavailable'
        const charterHolderId = shares?.charterHolderId
        const commonHolderId = shares?.commonHolderId
        const chartered = railroadState?.status === 'chartered' ? railroadState : undefined
        const home = chartered?.homeCityId ? board.city(chartered.homeCityId).name : startCities
        return {
            railroadId: railroad.id,
            abbreviation: railroad.abbreviation,
            status,
            colour: chartered?.colour,
            charterHolderId,
            commonHolderId,
            dividend:
                status === 'unavailable'
                    ? undefined
                    : shares?.charterFlipped
                      ? FLIPPED_CHARTER_DIVIDEND
                      : CHARTER_DIVIDEND,
            place:
                chartered === undefined
                    ? startCities
                    : charterHolderId !== undefined && commonHolderId !== undefined
                      ? ALL_SOLD
                      : home,
            plusOne: railroad.plusOne,
            pickable: pickableIds.includes(railroad.id),
            inPlay: railroad.id === inPlayId
        }
    })
}
