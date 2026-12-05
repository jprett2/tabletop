import { GameVisibility, type GameInfo } from '@tabletop/common'
import { GAME_VERSION } from './version.js'

export const SpInfo: GameInfo = {
    id: 'southern-pacific',
    metadata: {
        name: 'Southern Pacific',
        bggId: 253319,
        hasScores: true,
        designer: 'John Bohrer',
        description:
            'Invest in six railroads spreading across Texas and its neighbours: bid for shares, take the presidency, build or buy track for the railroads you run and decide what they pay out. Southern Pacific is by John Bohrer, published by Winsome Games.',
        year: '2018',
        minPlayers: 3,
        maxPlayers: 5,
        defaultPlayerCount: 4,
        version: GAME_VERSION,
        beta: true,
        visibility: GameVisibility.Alpha
    }
}
