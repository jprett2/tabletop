import RobotoCondensedBold from './RobotoCondensed-Bold-Latin.woff2'

// The map's one face, self-hosted as WOFF2 with its OFL text beside it: Roboto Condensed bold sets
// the place names and the figures on the map (ring tags, the margin panel) and the Business
// Interest card names; every other word keeps the platform's face. Its licence reserves no name,
// so it ships as its Latin face. The family is named for the title, so it never meets another
// game's copy of the same font.

/** The map's names and figures, and the card names. */
export const MapFamily = 'BR Roboto Condensed'

export type TableFace = { family: string; url: string; weight: string; style: 'normal' | 'italic' }

export const FontFaces: readonly TableFace[] = [
    { family: MapFamily, url: RobotoCondensedBold, weight: '700', style: 'normal' }
]
