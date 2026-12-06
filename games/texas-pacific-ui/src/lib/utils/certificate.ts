import { RailroadId } from '@tabletop/texas-pacific'

export type Certificate = {
    /** The company's name in capitals, as engraved on the arc. */
    name: string
    /** The line under the name. */
    kind: string
    /** The year the real company was founded. */
    year: number
    /** The railroad's engraving ink, its declared token. */
    ink: string
    /** A light railroad colour, laced in its ink rather than in paper. */
    light: boolean
    /** The name's size and letter spacing on the arc, so the longest names fit it. */
    nameSize: number
    nameSpacing: number
}

type Company = Pick<Certificate, 'kind' | 'year' | 'light'> & { arc: string }

// The founding years: the GH&H chartered 1853, the Missouri, Kansas & Texas incorporated 1870,
// the Missouri Pacific 1872, the Southern Pacific 1865, the Texas & Pacific chartered 1871. The
// GH&H's long name runs onto the line under the arc.
const COMPANIES: Record<RailroadId, Company> = {
    [RailroadId.GHH]: {
        arc: 'Galveston, Houston',
        kind: '& Henderson Rail Road Company',
        year: 1853,
        light: false
    },
    [RailroadId.KATY]: {
        arc: 'Missouri, Kansas & Texas',
        kind: 'Railway Company',
        year: 1870,
        light: false
    },
    [RailroadId.MP]: { arc: 'Missouri Pacific', kind: 'Railway Company', year: 1872, light: false },
    [RailroadId.SP]: {
        arc: 'Southern Pacific',
        kind: 'Rail Road Company',
        year: 1865,
        light: true
    },
    [RailroadId.TP]: { arc: 'Texas & Pacific', kind: 'Railway Company', year: 1871, light: false }
}

/** What one railroad's share certificate reads. */
export function certificateOf(railroadId: RailroadId): Certificate {
    const { arc, ...company } = COMPANIES[railroadId]
    const name = arc.toUpperCase()
    const long = name.length > 16
    return {
        ...company,
        name,
        ink: `var(--tp-engrave-${railroadId.toLowerCase()})`,
        nameSize: long ? 16.5 : name.length > 12 ? 19 : 24,
        nameSpacing: long ? 0.4 : 1
    }
}
