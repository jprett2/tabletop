import { MediaQuery } from 'svelte/reactivity'

// Which panes the table lays out, decided by the window's width only, never by the state
// (Colorado Midland's tableLayout). Widths are in rem, so a larger default font moves them too.

// From this width (1600 px at the default font size) the railroad cards leave the rows under the
// map for the platform's right pane; below it that pane would take the map's width.
export const RAILROADS_PANE_REM = 100

export type TablePanes = {
    // The railroad cards in the platform's right pane rather than under the map.
    railroadsInPane: boolean
}

// The panes at a window width in px, as the media queries below decide them.
export function panesAt(widthPx: number, remPx = 16): TablePanes {
    const width = widthPx / remPx
    return { railroadsInPane: width >= RAILROADS_PANE_REM }
}

export const RAILROADS_PANE_QUERY = `(min-width: ${RAILROADS_PANE_REM}rem)`

// The live panes, for the table's components.
export class TableLayout {
    private readonly railroadsPane = new MediaQuery(RAILROADS_PANE_QUERY)

    get railroadsInPane(): boolean {
        return this.railroadsPane.current
    }
}
