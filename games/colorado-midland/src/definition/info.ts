import { GameVisibility, type GameInfo } from '@tabletop/common'
import { GAME_VERSION } from './version.js'

export const ColoradoMidlandInfo: GameInfo = {
    id: 'colorado-midland',
    metadata: {
        name: 'Colorado Midland',
        bggId: 102151,
        hasScores: true,
        designer: 'John Bohrer',
        description:
            'Build the railroads of Colorado into its mining districts and profit from the mines they reach. Designed by John Bohrer, published by Winsome Games.',
        year: '2011',
        minPlayers: 3,
        maxPlayers: 5,
        defaultPlayerCount: 4,
        version: GAME_VERSION,
        beta: true,
        visibility: GameVisibility.Alpha
    }
}
