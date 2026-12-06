import { MediaQuery } from 'svelte/reactivity'

// Where the platform shows the sidebar beside the game column (Tailwind's sm and up), the map
// takes the column's full width and the tracks sit over the map's frame. On a phone the tracks
// sit at the top of the pane at the end of the row, above the railroads.
export const wideTable = new MediaQuery('(min-width: 40rem)')

// From 100rem (1600 px at the default size) the railroad cards leave the row under the map for the
// platform's end column; below it the end column would cut the game column and shrink the map.
export const railroadsPane = new MediaQuery('(width < 40rem), (min-width: 100rem)')
