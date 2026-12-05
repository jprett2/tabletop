import type { Color } from '@tabletop/common'

export enum RailroadId {
    SP = 'SP',
    TP = 'TP',
    MP = 'MP',
    MKT = 'MKT',
    SLSF = 'SLSF',
    GHH = 'GHH'
}

export type RailroadDefinition = {
    id: RailroadId
    shortName: string
    name: string
    color: Color
}

export type CityDefinition = {
    id: string
    name: string
    x: number
    y: number
}

export type LinkDefinition = {
    id: string
    ends: readonly [string, string]
}

export type MapDefinition = {
    cities: readonly CityDefinition[]
    links: readonly LinkDefinition[]
    homes: Readonly<Record<RailroadId, string>>
}
