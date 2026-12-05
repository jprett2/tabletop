import { MediaQuery } from 'svelte/reactivity'

// Which panes the table lays out, decided by the window's width only, never by the state
// (Colorado Midland's tableLayout). Widths are in rem, so a larger default font moves them too.

// Below this width (640 px at the default font size) the table is a phone's: the game column
// scrolls, and the status block and the railroad cards go to the right pane, a swipe away.
export const PHONE_REM = 40

// From this width (1600 px at the default font size) the railroad cards leave the rows under the
// map for the platform's right pane; below it that pane would take the map's width.
export const RAILROADS_PANE_REM = 100

export type TablePanes = {
    phone: boolean
    // The railroad cards in the platform's right pane rather than under the map.
    railroadsInPane: boolean
    // The status block in the right pane, above the cards, rather than beside the map.
    statusInPane: boolean
}

// The panes at a window width in px, as the media queries below decide them.
export function panesAt(widthPx: number, remPx = 16): TablePanes {
    const width = widthPx / remPx
    const phone = width < PHONE_REM
    return {
        phone,
        railroadsInPane: phone || width >= RAILROADS_PANE_REM,
        statusInPane: phone
    }
}

export const PHONE_QUERY = `(width < ${PHONE_REM}rem)`
export const RAILROADS_PANE_QUERY = `${PHONE_QUERY}, (min-width: ${RAILROADS_PANE_REM}rem)`

// The live panes, for the table's components.
export class TableLayout {
    private readonly phoneQuery = new MediaQuery(PHONE_QUERY)
    private readonly railroadsPane = new MediaQuery(RAILROADS_PANE_QUERY)

    get phone(): boolean {
        return this.phoneQuery.current
    }

    get railroadsInPane(): boolean {
        return this.railroadsPane.current
    }

    get statusInPane(): boolean {
        return this.phoneQuery.current
    }
}
