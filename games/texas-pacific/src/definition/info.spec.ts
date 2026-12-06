import { GameVisibility, TitleTag } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { TexasPacificInfo } from './info.js'
import { GAME_VERSION } from './version.js'

describe('TexasPacificInfo', () => {
    it('seats two to six players and defaults to four (rulings: players and starting cash)', () => {
        expect(TexasPacificInfo.metadata).toMatchObject({
            minPlayers: 2,
            maxPlayers: 6,
            defaultPlayerCount: 4
        })
    })

    it('offers no creation options: one map, no variants', () => {
        expect(TexasPacificInfo.configurator).toBeUndefined()
    })

    it('is an alpha title named Texas & Pacific, behind the beta flag', () => {
        expect(TexasPacificInfo.id).toBe('texas-pacific')
        expect(TexasPacificInfo.metadata).toMatchObject({
            name: 'Texas & Pacific',
            beta: true,
            visibility: GameVisibility.Alpha
        })
    })

    it('credits John Bohrer, 2010, first published by Winsome Games', () => {
        expect(TexasPacificInfo.metadata).toMatchObject({
            designer: 'John Bohrer',
            year: '2010',
            tags: [TitleTag.CubeRail, TitleTag.Winsome]
        })
        expect(TexasPacificInfo.metadata.description).toContain('Winsome Games')
    })

    it('records final scores, so finished games show and export each seat’s cash', () => {
        expect(TexasPacificInfo.metadata.hasScores).toBe(true)
    })

    it('names its BoardGameGeek entry', () => {
        expect(TexasPacificInfo.metadata.bggId).toBe(75360)
    })

    it('reports the generated game version, 0.1.0 at first release', () => {
        expect(TexasPacificInfo.metadata.version).toBe(GAME_VERSION)
        expect(GAME_VERSION).toBe('0.1.0')
    })
})
