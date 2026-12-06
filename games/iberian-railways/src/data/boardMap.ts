import { assert, assertExists } from '@tabletop/common'
import {
    HEX_KIND_RULES,
    isNamedKind,
    isUrbanKind,
    type HexKind,
    type HexKindRule,
    type NamedKind,
    type UnnamedKind
} from './hexKinds.js'
import { compareReadingOrder, neighbourCellIds, type HexId } from './hexes.js'

export type UnnamedHex = { readonly id: HexId; readonly kind: UnnamedKind }
export type NamedHex = { readonly id: HexId; readonly kind: NamedKind; readonly name: string }
export type MapHex = UnnamedHex | NamedHex

export type MapDefinition = {
    readonly hexes: readonly MapHex[]
}

// A board as printed, pointy-top in printed rows. Two hexes are adjacent when they share a side.
export class BoardMap {
    // In reading order.
    readonly hexes: readonly MapHex[]

    private readonly hexesById: ReadonlyMap<string, MapHex>
    private readonly adjacency: ReadonlyMap<HexId, readonly HexId[]>

    constructor(definition: MapDefinition) {
        this.hexes = [...definition.hexes].sort((a, b) => compareReadingOrder(a.id, b.id))
        this.hexesById = new Map(this.hexes.map((hex) => [hex.id, hex]))
        assert(this.hexesById.size === definition.hexes.length, 'A map repeats a hex id')
        this.adjacency = new Map(
            this.hexes.map((hex) => [
                hex.id,
                neighbourCellIds(hex.id).filter((cellId) => this.hexesById.has(cellId))
            ])
        )
    }

    hasHex(hexId: string): hexId is HexId {
        return this.hexesById.has(hexId)
    }

    hex(hexId: HexId): MapHex {
        const hex = this.hexesById.get(hexId)
        assertExists(hex, `No hex ${hexId} on the map`)
        return hex
    }

    kind(hexId: HexId): HexKind {
        return this.hex(hexId).kind
    }

    rule(hexId: HexId): HexKindRule {
        return HEX_KIND_RULES[this.kind(hexId)]
    }

    isUrban(hexId: HexId): boolean {
        return isUrbanKind(this.kind(hexId))
    }

    nameOf(hexId: HexId): string | undefined {
        const hex = this.hex(hexId)
        return isNamedHex(hex) ? hex.name : undefined
    }

    hexesOfKind(kind: HexKind): HexId[] {
        return this.hexes.filter((hex) => hex.kind === kind).map((hex) => hex.id)
    }

    adjacentHexIds(hexId: HexId): readonly HexId[] {
        const adjacent = this.adjacency.get(hexId)
        assertExists(adjacent, `No hex ${hexId} on the map`)
        return adjacent
    }

    areAdjacent(a: HexId, b: HexId): boolean {
        return this.adjacentHexIds(a).includes(b)
    }
}

export function isNamedHex(hex: MapHex): hex is NamedHex {
    return isNamedKind(hex.kind)
}
