import { ConfigOptionType, GameVisibility } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { MAP_DETAILS, MAP_IDS } from '../data/maps.js'
import { mapFromConfig } from './config.js'
import { GulfMobileOhioInfo } from './info.js'
import { GAME_VERSION } from './version.js'

describe('GulfMobileOhioInfo', () => {
    it('seats three to five players and defaults to four (rules-interpretations: Players and money)', () => {
        expect(GulfMobileOhioInfo.metadata).toMatchObject({
            minPlayers: 3,
            maxPlayers: 5,
            defaultPlayerCount: 4
        })
    })

    it('offers one creation option, the map, Southern US by default and always shown (rules-interpretations: Maps)', () => {
        const configurator = GulfMobileOhioInfo.configurator
        expect(configurator?.options).toHaveLength(1)
        expect(configurator?.options[0]).toMatchObject({
            id: 'map',
            type: ConfigOptionType.List,
            name: 'Map',
            default: 'south',
            alwaysShow: true
        })
    })

    it('lists the three maps by name: Southern US, France and Germany (rules-interpretations: Maps)', () => {
        const option = GulfMobileOhioInfo.configurator?.options[0]
        expect(option?.type === ConfigOptionType.List ? option.options : []).toEqual(
            MAP_IDS.map((mapId) => ({
                name: MAP_DETAILS[mapId].name,
                value: mapId,
                description: MAP_DETAILS[mapId].description
            }))
        )
        expect(MAP_IDS.map((mapId) => MAP_DETAILS[mapId].name)).toEqual([
            'Southern US',
            'France',
            'Germany'
        ])
    })

    it('accepts every map, and a game that names none', () => {
        const configurator = GulfMobileOhioInfo.configurator
        for (const mapId of MAP_IDS) {
            expect(() => configurator?.validateConfig({ map: mapId })).not.toThrow()
        }
        expect(() => configurator?.validateConfig({})).not.toThrow()
        expect(() => configurator?.validateConfig({ map: 'mars' })).toThrow()
    })

    it('plays the Southern US in a game that names no map (rules-interpretations: Maps)', () => {
        expect(mapFromConfig({})).toBe('south')
        for (const mapId of MAP_IDS) {
            expect(mapFromConfig({ map: mapId })).toBe(mapId)
        }
        expect(() => mapFromConfig({ map: 'mars' })).toThrow(/mars/)
    })

    it('is an alpha title named Gulf, Mobile & Ohio, behind the beta flag', () => {
        expect(GulfMobileOhioInfo.metadata).toMatchObject({
            name: 'Gulf, Mobile & Ohio',
            beta: true,
            visibility: GameVisibility.Alpha
        })
    })

    it('credits John Bohrer, 2008, published by Winsome Games', () => {
        expect(GulfMobileOhioInfo.metadata).toMatchObject({
            designer: 'John Bohrer',
            year: '2008'
        })
        expect(GulfMobileOhioInfo.metadata.description).toContain('Winsome Games')
    })

    it('records final scores, so finished games show and export each seat’s victory points', () => {
        expect(GulfMobileOhioInfo.metadata.hasScores).toBe(true)
    })

    it('names its BoardGameGeek entry', () => {
        expect(GulfMobileOhioInfo.metadata.bggId).toBe(36424)
    })

    it('reports the generated game version, 0.1.0 at first release', () => {
        expect(GulfMobileOhioInfo.metadata.version).toBe(GAME_VERSION)
        expect(GAME_VERSION).toBe('0.1.0')
    })
})
