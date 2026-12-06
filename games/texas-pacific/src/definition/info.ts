import { TitleTag, GameVisibility, type GameInfo } from '@tabletop/common'
import { GAME_VERSION } from './version.js'

export const TexasPacificInfo: GameInfo = {
    id: 'texas-pacific',
    metadata: {
        name: 'Texas & Pacific',
        bggId: 75360,
        hasScores: true,
        designer: 'John Bohrer',
        description:
            'Buy certificates in five railroads and build their track west across Texas toward El Paso and Albuquerque, sharing in the dividends they pay. First published by Winsome Games.',
        year: '2010',
        minPlayers: 2,
        maxPlayers: 6,
        defaultPlayerCount: 4,
        version: GAME_VERSION,
        tags: [TitleTag.CubeRail, TitleTag.Winsome],
        beta: true,
        visibility: GameVisibility.Alpha
    }
}
