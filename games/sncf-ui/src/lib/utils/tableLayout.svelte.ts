import { MediaQuery } from 'svelte/reactivity'

// On a phone the Railroads panel and the points track take the pane a swipe to the end; wider, they
// sit beside and under the map (the map is limited by height there, so the column beside it costs
// the map nothing). Decided by the window's size only, never by the state.
export const railroadsPane = new MediaQuery('(width < 40rem)')
