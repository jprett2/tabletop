import { GameVisibility, type GameInfo } from '@tabletop/common'
import { BalkanRailwaysPreferenceDefinition } from './preferences.js'
import { GAME_VERSION } from './version.js'

// Three to five players, as the box holds five cube sets. One board, so no configuration.
export const BalkanRailwaysInfo: GameInfo = {
    id: 'balkan-railways',
    metadata: {
        name: 'Balkan Railways',
        bggId: 380891,
        hasScores: true,
        designer: 'John Bohrer',
        description:
            'Build railways across the Balkans from Trieste to Istanbul, borrowing to pay for track as your lines reach its towns and cities. Balkan Railways is by John Bohrer, first published by Winsome Games in 2021 and by Rio Grande Games in 2023.',
        year: '2021',
        minPlayers: 3,
        maxPlayers: 5,
        defaultPlayerCount: 4,
        version: GAME_VERSION,
        beta: true,
        visibility: GameVisibility.Alpha
    },
    preferences: BalkanRailwaysPreferenceDefinition
}
