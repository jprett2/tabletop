import type { BoardLookPreference, HexId, HexKind } from '@tabletop/iberian-railways'
import { HEX_ATLAS_FILL } from '$lib/data/coast.js'

// The urban kinds that carry a name bar, and each bar's colour and text ink.
export type BarKind = 'town' | 'minor-city' | 'major-city' | 'lisbon'

const BAR_KINDS: readonly BarKind[] = ['town', 'minor-city', 'major-city', 'lisbon']

export function isBarKind(kind: HexKind): kind is BarKind {
    return BAR_KINDS.some((barKind) => barKind === kind)
}

export const BAR_FILL: Readonly<Record<BarKind, string>> = {
    town: 'var(--br-town)',
    'minor-city': 'var(--br-minor-city)',
    'major-city': 'var(--br-major-city)',
    lisbon: 'var(--br-lisbon)'
}

export const BAR_INK: Readonly<Record<BarKind, string>> = {
    town: 'var(--br-on-town)',
    'minor-city': 'var(--br-on-city)',
    'major-city': 'var(--br-on-city)',
    lisbon: 'var(--br-on-city)'
}

// A hex's flat fill in a look: Madrid's ring and inner hex in both, otherwise the classic pale
// green or the atlas's softened terrain.
export function hexFill(hexId: HexId, kind: HexKind, look: BoardLookPreference): string {
    if (kind === 'outer-madrid') {
        return 'var(--br-madrid)'
    }
    if (kind === 'inner-madrid') {
        return 'var(--br-madrid-inner)'
    }
    return look === 'atlas' ? HEX_ATLAS_FILL[hexId] : 'var(--br-rural)'
}

// The ring inside a hills or river hex.
export const TERRAIN_RING: Partial<Readonly<Record<HexKind, string>>> = {
    hills: 'var(--br-hills)',
    river: 'var(--br-river)'
}

// A kind's word, for a hex's accessible name where it has no place name.
export const KIND_WORD: Readonly<Record<HexKind, string>> = {
    plain: 'Plain',
    hills: 'Hills',
    river: 'River',
    town: 'Town',
    'minor-city': 'Minor city',
    'major-city': 'Major city',
    lisbon: 'Lisbon',
    'outer-madrid': 'Madrid',
    'inner-madrid': 'Madrid'
}
