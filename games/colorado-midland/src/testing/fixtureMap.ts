import { HexOrientation } from '@tabletop/common'
import type { MapDefinition } from '../data/boardMap.js'

// An invented map for specs, never the game's. Pointy hexes; one impassable side, between hex.1.0
// and hex.1.1.
//
//   r 0    Denver     normal     difficult  pass       Leadville     (q 0 to 4)
//   r 1         normal     normal     difficult  normal     Aspen    (q 0 to 4)
//   r 2    Pueblo     normal     normal     normal     normal        (q -1 to 3)
export const FIXTURE_MAP: MapDefinition = {
    orientation: HexOrientation.Pointy,
    hexes: [
        { id: 'hex.0.0', terrain: 'city', cityId: 'denver' },
        { id: 'hex.1.0', terrain: 'normal' },
        { id: 'hex.2.0', terrain: 'difficult' },
        { id: 'hex.3.0', terrain: 'pass' },
        { id: 'hex.4.0', terrain: 'district', districtId: 'leadville' },
        { id: 'hex.0.1', terrain: 'normal' },
        { id: 'hex.1.1', terrain: 'normal' },
        { id: 'hex.2.1', terrain: 'difficult' },
        { id: 'hex.3.1', terrain: 'normal' },
        { id: 'hex.4.1', terrain: 'district', districtId: 'aspen' },
        { id: 'hex.-1.2', terrain: 'city', cityId: 'pueblo' },
        { id: 'hex.0.2', terrain: 'normal' },
        { id: 'hex.1.2', terrain: 'normal' },
        { id: 'hex.2.2', terrain: 'normal' },
        { id: 'hex.3.2', terrain: 'normal' }
    ],
    impassable: [['hex.1.0', 'hex.1.1']]
}
