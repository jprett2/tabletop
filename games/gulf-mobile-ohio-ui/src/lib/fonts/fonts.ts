import RobotoCondensedBold from './RobotoCondensed-Bold-Latin.woff2'

// The map's one face, self-hosted as WOFF2 with its OFL text beside it (Wabash Cannonball's file,
// as Colorado Midland ships it): Roboto Condensed bold sets the map's names, tags and figures, and
// every other word keeps the platform's face. Its licence reserves no name, so it ships as its
// Latin face. The family is named for the title, so it never meets another game's copy of the
// same font.

/** The map's names, tags and figures. */
export const MapFamily = 'GMO Roboto Condensed'

export type TableFace = { family: string; url: string; weight: string; style: 'normal' | 'italic' }

export const FontFaces: readonly TableFace[] = [
    { family: MapFamily, url: RobotoCondensedBold, weight: '700', style: 'normal' }
]
