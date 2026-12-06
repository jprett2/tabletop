import { GameVisibility, TitleTag, type GameInfo } from '@tabletop/common'
import { IberianRailwaysPreferenceDefinition } from './preferences.js'
import { GAME_VERSION } from './version.js'

// Three to five players, as the box holds five cube sets. One board, so no configuration.
export const IberianRailwaysInfo: GameInfo = {
    id: 'iberian-railways',
    metadata: {
        name: 'Iberian Railways',
        bggId: 228371,
        hasScores: true,
        designer: 'John Bohrer',
        description:
            'Build railways across Spain and Portugal, borrowing to pay for track as your lines reach their towns and cities. Iberian Railways is by John Bohrer, first published by Winsome Games in 2017 and by Rio Grande Games in 2020.',
        year: '2017',
        minPlayers: 3,
        maxPlayers: 5,
        defaultPlayerCount: 4,
        version: GAME_VERSION,
        tags: [TitleTag.CubeRail, TitleTag.Winsome],
        beta: true,
        visibility: GameVisibility.Alpha
    },
    preferences: IberianRailwaysPreferenceDefinition
}
