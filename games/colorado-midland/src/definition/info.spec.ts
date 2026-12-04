import { GameVisibility } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { ColoradoMidlandInfo } from './info.js'
import { GAME_VERSION } from './version.js'

describe('ColoradoMidlandInfo', () => {
    it('seats three to five players and defaults to four (rules-interpretations: Players)', () => {
        expect(ColoradoMidlandInfo.metadata).toMatchObject({
            minPlayers: 3,
            maxPlayers: 5,
            defaultPlayerCount: 4
        })
    })

    it('offers no creation options: one map, no variants', () => {
        expect(ColoradoMidlandInfo.configurator).toBeUndefined()
    })

    it('is an alpha title named Colorado Midland, behind the beta flag', () => {
        expect(ColoradoMidlandInfo.metadata).toMatchObject({
            name: 'Colorado Midland',
            beta: true,
            visibility: GameVisibility.Alpha
        })
    })

    it('credits John Bohrer, 2011', () => {
        expect(ColoradoMidlandInfo.metadata).toMatchObject({
            designer: 'John Bohrer',
            year: '2011'
        })
    })

    it('records final scores, so finished games show and export each seat’s victory points', () => {
        expect(ColoradoMidlandInfo.metadata.hasScores).toBe(true)
    })

    it('names its BoardGameGeek entry', () => {
        expect(ColoradoMidlandInfo.metadata.bggId).toBe(102151)
    })

    it('reports the generated game version, 0.1.0 at first release', () => {
        expect(ColoradoMidlandInfo.metadata.version).toBe(GAME_VERSION)
        expect(GAME_VERSION).toBe('0.1.0')
    })
})
