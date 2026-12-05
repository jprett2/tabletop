import { RailroadId, type MapDefinition } from '../types.js'
import { CITIES, LINKS } from './data.js'

// Provisional: these cities, positions and links stand in until the printed board's are
// transcribed.
export const SOUTHERN_PACIFIC: MapDefinition = {
    cities: CITIES,
    links: LINKS,
    homes: {
        [RailroadId.SP]: 'beaumont',
        [RailroadId.TP]: 'marshall',
        [RailroadId.MP]: 'texarkana',
        [RailroadId.MKT]: 'mcalester',
        [RailroadId.SLSF]: 'fort-smith',
        [RailroadId.GHH]: 'galveston'
    }
}
