import { MediaQuery } from 'svelte/reactivity'

// Where the platform shows the sidebar beside the game column (Tailwind's sm and up), the railroad
// cards stand in a column beside the map. On a phone they go to the pane a swipe to the end, and
// the game column keeps the action box, the map and a status line.
export const wideTable = new MediaQuery('(min-width: 40rem)')

// From this width the status block and the railroad cards stand in a column beside the map; below
// it, down to the phone layout, they sit in a grid under the map so the map keeps its width.
export const cardsBeside = new MediaQuery('(min-width: 64rem)')
