import { Color, assertExists } from '@tabletop/common'
import {
    DALLAS,
    GALVESTON,
    HexKind,
    LITTLE_ROCK,
    NEW_ORLEANS,
    WICHITA,
    mapHex,
    type HexId
} from './map.js'

export enum RailroadId {
    GHH = 'GHH',
    KATY = 'KATY',
    MP = 'MP',
    SP = 'SP',
    TP = 'TP'
}

export type RailroadDefinition = {
    id: RailroadId
    name: string
    abbreviation: string
    color: Color
    startHexId: HexId
    startIncome?: number
    shares: number
    cubes: number
}

const MAX_TRACK_PER_DECISION = 3

const START_CUBE_AND_INCOME_MARKER = 2

export const RAILROADS: readonly RailroadDefinition[] = [
    {
        id: RailroadId.GHH,
        name: 'Galveston, Houston & Henderson',
        abbreviation: 'GH&H',
        color: Color.Red,
        startHexId: GALVESTON,
        startIncome: 3,
        shares: 2,
        cubes: 14
    },
    {
        id: RailroadId.KATY,
        name: 'Missouri-Kansas-Texas',
        abbreviation: 'Katy',
        color: Color.Blue,
        startHexId: WICHITA,
        startIncome: 4,
        shares: 4,
        cubes: 18
    },
    {
        id: RailroadId.MP,
        name: 'Missouri Pacific',
        abbreviation: 'MP',
        color: Color.Green,
        startHexId: LITTLE_ROCK,
        startIncome: 5,
        shares: 5,
        cubes: 20
    },
    {
        id: RailroadId.SP,
        name: 'Southern Pacific',
        abbreviation: 'SP',
        color: Color.Yellow,
        startHexId: NEW_ORLEANS,
        startIncome: 6,
        shares: 6,
        cubes: 22
    },
    {
        id: RailroadId.TP,
        name: 'Texas & Pacific',
        abbreviation: 'T&P',
        color: Color.Black,
        startHexId: DALLAS,
        shares: 3,
        cubes: 16
    }
]

export const RAILROAD_IDS: readonly RailroadId[] = RAILROADS.map((railroad) => railroad.id)

export const OPENING_AUCTION_ORDER: readonly RailroadId[] = [
    RailroadId.GHH,
    RailroadId.KATY,
    RailroadId.MP,
    RailroadId.SP
]

export function railroadDefinition(id: RailroadId): RailroadDefinition {
    const definition = RAILROADS.find((railroad) => railroad.id === id)
    assertExists(definition, `Unknown railroad ${id}`)
    return definition
}

// Dallas, where the T&P opens, is a city any railroad may enter (rulings: Dallas is open).
export function startCityRailroad(hexId: HexId): RailroadId | undefined {
    if (mapHex(hexId).kind !== HexKind.StartCity) {
        return undefined
    }
    return RAILROADS.find((railroad) => railroad.startHexId === hexId)?.id
}

// Rulings, buildable track: the start-city cube and the income marker are never built.
export function buildableCubes(id: RailroadId): number {
    return railroadDefinition(id).cubes - START_CUBE_AND_INCOME_MARKER
}

// Track Decision: up to three track; the T&P has no such limit.
export function trackLimit(id: RailroadId): number | undefined {
    return id === RailroadId.TP ? undefined : MAX_TRACK_PER_DECISION
}
