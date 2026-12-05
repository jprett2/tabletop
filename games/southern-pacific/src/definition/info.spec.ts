import { describe, expect, it } from 'vitest'
import { GameVisibility } from '@tabletop/common'
import { Definition } from './definition.js'
import { SpInfo } from './info.js'
import { GAME_VERSION } from './version.js'

describe('Southern Pacific catalogue information', () => {
    it('names the title, its designer, year and BoardGameGeek entry', () => {
        expect(SpInfo.id).toBe('southern-pacific')
        expect(SpInfo.metadata.name).toBe('Southern Pacific')
        expect(SpInfo.metadata.designer).toBe('John Bohrer')
        expect(SpInfo.metadata.year).toBe('2018')
        expect(SpInfo.metadata.bggId).toBe(253319)
    })

    it('seats three to five players, four by default', () => {
        expect(SpInfo.metadata.minPlayers).toBe(3)
        expect(SpInfo.metadata.maxPlayers).toBe(5)
        expect(SpInfo.metadata.defaultPlayerCount).toBe(4)
    })

    it('has numeric scores and ships as a beta alpha at version 0.1.0', () => {
        expect(SpInfo.metadata.hasScores).toBe(true)
        expect(SpInfo.metadata.beta).toBe(true)
        expect(SpInfo.metadata.visibility).toBe(GameVisibility.Alpha)
        expect(SpInfo.metadata.version).toBe(GAME_VERSION)
        expect(GAME_VERSION).toBe('0.1.0')
    })

    it('has no configurator options', () => {
        expect(Definition.info.configurator).toBeUndefined()
    })
})
