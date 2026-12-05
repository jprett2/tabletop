import { GameVisibility, type GameInfo } from '@tabletop/common'
import { GulfMobileOhioConfigurator } from './config.js'
import { GAME_VERSION } from './version.js'

export const GulfMobileOhioInfo: GameInfo = {
    id: 'gulf-mobile-ohio',
    metadata: {
        name: 'Gulf, Mobile & Ohio',
        bggId: 36424,
        hasScores: true,
        designer: 'John Bohrer',
        description:
            'Bid for the railroads of the American South and build their track from city to city. Designed by John Bohrer, published by Winsome Games.',
        year: '2008',
        minPlayers: 3,
        maxPlayers: 5,
        defaultPlayerCount: 4,
        version: GAME_VERSION,
        beta: true,
        visibility: GameVisibility.Alpha
    },
    configurator: new GulfMobileOhioConfigurator()
}
