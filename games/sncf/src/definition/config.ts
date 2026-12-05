import * as Type from 'typebox'
import {
    assertExists,
    BaseConfigurator,
    ConfigOptionType,
    type GameConfig,
    type GameConfigOptions
} from '@tabletop/common'
import { MAP_DETAILS, MAP_IDS, MapId } from '../data/maps.js'

export type SncfGameConfig = Type.Static<typeof SncfGameConfig>
export const SncfGameConfig = Type.Object({
    map: Type.Optional(MapId)
})

// France is played first and is the default; a game that names no map plays France.
const DEFAULT_MAP: MapId = 'map.fr'

export const SncfGameConfigOptions: GameConfigOptions = [
    {
        id: 'map',
        type: ConfigOptionType.List,
        name: 'Map',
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

export class SncfConfigurator extends BaseConfigurator {
    schema = SncfGameConfig
    options = SncfGameConfigOptions
}

// The side of the board a game is created on.
export function mapFromConfig(config: GameConfig): MapId {
    if (config.map === undefined) return DEFAULT_MAP
    const mapId = MAP_IDS.find((known) => known === config.map)
    assertExists(mapId, `Unknown SNCF map ${String(config.map)}`)
    return mapId
}
