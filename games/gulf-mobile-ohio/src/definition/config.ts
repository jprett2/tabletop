import * as Type from 'typebox'
import {
    assertExists,
    BaseConfigurator,
    ConfigOptionType,
    type GameConfig,
    type GameConfigOptions
} from '@tabletop/common'
import { MAP_DETAILS, MAP_IDS, MapId } from '../data/maps.js'

export type GulfMobileOhioGameConfig = Type.Static<typeof GulfMobileOhioGameConfig>
export const GulfMobileOhioGameConfig = Type.Object({
    map: Type.Optional(MapId)
})

// The base game's map, which a game that names no map plays (rules-interpretations: Maps).
const DEFAULT_MAP: MapId = 'south'

export const GulfMobileOhioGameConfigOptions: GameConfigOptions = [
    {
        id: 'map',
        type: ConfigOptionType.List,
        name: 'Map',
        // Older site forms show only this, so it names every map.
        description: MAP_IDS.map(
            (mapId) => `${MAP_DETAILS[mapId].name}: ${MAP_DETAILS[mapId].description}`
        ).join(' '),
        default: DEFAULT_MAP,
        options: MAP_IDS.map((mapId) => ({
            name: MAP_DETAILS[mapId].name,
            value: mapId,
            description: MAP_DETAILS[mapId].description
        })),
        alwaysShow: true
    }
]

export class GulfMobileOhioConfigurator extends BaseConfigurator {
    schema = GulfMobileOhioGameConfig
    options = GulfMobileOhioGameConfigOptions
}

// The map a game is created on; a game that names none plays the Southern US.
export function mapFromConfig(config: GameConfig): MapId {
    if (config.map === undefined) return DEFAULT_MAP
    const mapId = MAP_IDS.find((known) => known === config.map)
    assertExists(mapId, `Unknown Gulf, Mobile & Ohio map ${String(config.map)}`)
    return mapId
}
