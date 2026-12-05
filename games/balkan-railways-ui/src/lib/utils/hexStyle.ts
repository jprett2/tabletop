import type { HexKind } from '@tabletop/balkan-railways'

// Each kind's flat fill.
export const KIND_FILL: Readonly<Record<HexKind, string>> = {
    plain: 'var(--br-plain)',
    hills: 'var(--br-hills)',
    mountain: 'var(--br-mountain)',
    trieste: 'var(--br-trieste)',
    town: 'var(--br-town)',
    'minor-city': 'var(--br-minor-city)',
    'major-city': 'var(--br-major-city)',
    'major-capital': 'var(--br-major-capital)',
    'istanbul-approach': 'var(--br-approach)',
    istanbul: 'var(--br-istanbul)'
}

// The letter in a white disc that names an urban kind, and its ink.
export const KIND_LETTER: Partial<Record<HexKind, { letter: string; ink: string }>> = {
    town: { letter: 'T', ink: 'var(--br-town-mark)' },
    'minor-city': { letter: 'C', ink: 'var(--br-minor-city-mark)' },
    'major-city': { letter: 'M', ink: 'var(--br-major-city-mark)' },
    'major-capital': { letter: '★', ink: 'var(--br-major-capital-mark)' },
    'istanbul-approach': { letter: 'A', ink: 'var(--br-approach-mark)' }
}

// The ink a name is set in on its hex's fill.
export function nameInk(kind: HexKind): string {
    return kind === 'trieste' ? 'var(--br-on-trieste)' : 'var(--br-ink)'
}

// The halo under a name: its own hex's fill, so a railway link passes under it; inner Istanbul's
// name sits on its hatch, so a paler grey.
export function nameHalo(kind: HexKind): string {
    return kind === 'istanbul' ? 'var(--br-istanbul-halo)' : KIND_FILL[kind]
}

// A kind's word, for a hex's accessible name where it has no place name.
export const KIND_WORD: Readonly<Record<HexKind, string>> = {
    plain: 'Plain',
    hills: 'Hills',
    mountain: 'Mountain',
    trieste: 'Trieste',
    town: 'Town',
    'minor-city': 'Minor City',
    'major-city': 'Major City',
    'major-capital': 'Major Capital',
    'istanbul-approach': 'Istanbul Approach',
    istanbul: 'Istanbul'
}
