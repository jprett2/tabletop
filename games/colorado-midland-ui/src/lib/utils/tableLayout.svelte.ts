import { MediaQuery } from 'svelte/reactivity'

// From this width (1600 px at the default font size) the railroad cards leave the row under the
// map for the platform's end column; below it that column would take the map's width.
export const RAILROADS_PANE_WIDTH = '100rem'

// The railroads take a pane of their own on wide screens (the end column) and on phones (the pane
// a swipe to the end); between the two, their cards sit in a row under the map. Decided by the
// window's size only, never by the state.
export const railroadsPane = new MediaQuery(`(width < 40rem), (min-width: ${RAILROADS_PANE_WIDTH})`)
