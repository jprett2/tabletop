import { BOARD, type BoardRect } from './boardGeometry.js'

// The margin panel's layout, in map units, drawn on the board in its south-west corner, the
// Adriatic, where there are no hexes: "Actions" over four boxes, then "Build limit" with boxes
// 3 to 8, and once claimed an "Orient Express" row between them.
export const PANEL = {
    x: 12,
    width: 300,
    bottomGap: 10,
    padding: 9,
    titleSize: 11.5,
    titleHeight: 13,
    gap: 6,
    boxHeight: 44,
    boxGap: 5,
    limitHeight: 20,
    limitBox: 22,
    limitGap: 4,
    claimHeight: 18,
    awardRow: 17,
    awards: 7,
    locomotive: { width: 18, height: 11, gap: 3, perRow: 3 }
} as const

// The panel's own height: with an Orient Express row once it is claimed.
export function panelHeight(claimed: boolean): number {
    const base =
        PANEL.padding +
        PANEL.titleHeight +
        PANEL.boxGap +
        PANEL.boxHeight +
        PANEL.gap +
        PANEL.limitHeight +
        PANEL.padding
    return claimed ? base + PANEL.gap + PANEL.claimHeight : base
}

export function panelRect(claimed: boolean): BoardRect {
    const height = panelHeight(claimed)
    return {
        x: PANEL.x,
        y: BOARD.height - PANEL.bottomGap - height,
        width: PANEL.width,
        height
    }
}

// The four action boxes side by side under the title.
export function actionBoxRect(panel: BoardRect, index: number): BoardRect {
    const width = (panel.width - 2 * PANEL.padding - 3 * PANEL.boxGap) / 4
    return {
        x: panel.x + PANEL.padding + index * (width + PANEL.boxGap),
        y: panel.y + PANEL.padding + PANEL.titleHeight + PANEL.boxGap,
        width,
        height: PANEL.boxHeight
    }
}

// At the end the same corner holds the seven awards under "Awards", one row each, its foot where
// the panel's foot was.
export function awardsPanelRect(): BoardRect {
    const height =
        PANEL.padding +
        PANEL.titleHeight +
        PANEL.boxGap +
        PANEL.awards * PANEL.awardRow +
        PANEL.padding
    return {
        x: PANEL.x,
        y: BOARD.height - PANEL.bottomGap - height,
        width: PANEL.width,
        height
    }
}
