import { ConfigOptionType, GameVisibility } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { MAP_DETAILS, MAP_IDS } from '../data/maps.js'
import { mapFromConfig } from './config.js'
import { SncfInfo } from './info.js'
import { GAME_VERSION } from './version.js'

describe('SncfInfo (Setup)', () => {
    it('seats three to six players and defaults to four (rules-interpretations: Players)', () => {
        expect(SncfInfo.metadata).toMatchObject({
            minPlayers: 3,
            maxPlayers: 6,
            defaultPlayerCount: 4
        })
    })

    it('offers one creation option, the map, France by default and always shown', () => {
        const configurator = SncfInfo.configurator
        expect(configurator?.options).toHaveLength(1)
        expect(configurator?.options[0]).toMatchObject({
            id: 'map',
            type: ConfigOptionType.List,
            name: 'Map',
            default: 'map.fr',
            alwaysShow: true
        })
    })

    it('lists France and Germany by name, and nothing else', () => {
        const option = SncfInfo.configurator?.options[0]
        expect(option?.type === ConfigOptionType.List ? option.options : []).toEqual(
            MAP_IDS.map((mapId) => ({
                name: MAP_DETAILS[mapId].name,
                value: mapId,
                description: MAP_DETAILS[mapId].description
            }))
        )
        expect(MAP_IDS.map((mapId) => MAP_DETAILS[mapId].name)).toEqual(['France', 'Germany'])
    })

    it('plays France when a game names no map, and the map a game names otherwise', () => {
        expect(mapFromConfig({})).toBe('map.fr')
        expect(mapFromConfig({ map: 'map.de' })).toBe('map.de')
        expect(() => mapFromConfig({ map: 'map.usa' })).toThrow()
    })

    it('is an alpha title named SNCF: France & Germany, behind the beta flag', () => {
        expect(SncfInfo.metadata).toMatchObject({
            name: 'SNCF: France & Germany',
            beta: true,
            visibility: GameVisibility.Alpha
        })
    })

    it('credits John Bohrer, 2010, and names Winsome Games in the description', () => {
        expect(SncfInfo.metadata).toMatchObject({ designer: 'John Bohrer', year: '2010' })
        expect(SncfInfo.metadata.description).toContain('Winsome Games')
    })

    it('records final scores, so finished games show and export each seat’s points', () => {
        expect(SncfInfo.metadata.hasScores).toBe(true)
    })

    it('names its BoardGameGeek entry', () => {
        expect(SncfInfo.metadata.bggId).toBe(75358)
    })

    it('reports the generated game version, 0.1.0 at first release', () => {
        expect(SncfInfo.metadata.version).toBe(GAME_VERSION)
        expect(GAME_VERSION).toBe('0.1.0')
    })
})
