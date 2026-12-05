import { GameVisibility, type GameInfo } from '@tabletop/common'
import { SncfConfigurator } from './config.js'
import { GAME_VERSION } from './version.js'

// Setup: the opening draw and stock limit tables cover three to six players. The map is chosen at
// creation. Scoring: each seat's points are its score.
export const SncfInfo: GameInfo = {
    id: 'sncf',
    metadata: {
        name: 'SNCF: France & Germany',
        bggId: 75358,
        hasScores: true,
        designer: 'John Bohrer',
        description:
            'Hold railroad stock in secret and build track across France or Germany, so the railroads you hold reach the cities that make them worth the most. Designed by John Bohrer, published by Winsome Games.',
        year: '2010',
        minPlayers: 3,
        maxPlayers: 6,
        defaultPlayerCount: 4,
        version: GAME_VERSION,
        beta: true,
        visibility: GameVisibility.Alpha
    },
    configurator: new SncfConfigurator()
}
