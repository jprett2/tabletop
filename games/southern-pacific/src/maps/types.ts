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
