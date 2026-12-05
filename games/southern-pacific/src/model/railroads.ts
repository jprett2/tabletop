import { Color, assertExists } from '@tabletop/common'
import { RailroadId, type RailroadDefinition } from '../maps/types.js'

// In Railroad Order: the order of the initial auctions and of every round's operations.
export const RAILROADS: readonly RailroadDefinition[] = [
    { id: RailroadId.SP, shortName: 'SP', name: 'Southern Pacific', color: Color.Purple },
    { id: RailroadId.TP, shortName: 'T&P', name: 'Texas & Pacific', color: Color.Black },
    { id: RailroadId.MP, shortName: 'MP', name: 'Missouri Pacific', color: Color.Blue },
    { id: RailroadId.MKT, shortName: 'MKT', name: 'Missouri–Kansas–Texas', color: Color.Green },
    { id: RailroadId.SLSF, shortName: 'SLSF', name: 'St. Louis–San Francisco', color: Color.Red },
    {
        id: RailroadId.GHH,
        shortName: 'GH&H',
        name: 'Galveston, Houston & Henderson',
        color: Color.Orange
    }
]

export const RAILROAD_ORDER: readonly RailroadId[] = RAILROADS.map((railroad) => railroad.id)

export function railroadDefinition(railroadId: RailroadId): RailroadDefinition {
    const railroad = RAILROADS.find((candidate) => candidate.id === railroadId)
    assertExists(railroad, `Unknown railroad ${railroadId}`)
    return railroad
}
