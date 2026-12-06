import type { Point } from '@tabletop/common'
import {
    ACTION_SPACES,
    type ActionSpace,
    type HydratedBalkanRailwaysGameState
} from '@tabletop/balkan-railways'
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

export type LocomotiveBox = { space: ActionSpace; playerIds: string[] }

type PanelState = Pick<
    HydratedBalkanRailwaysGameState,
    'turnManager' | 'out' | 'getPlayerState' | 'orientExpress'
>

// Each action box with the locomotives of the players whose last action it was, in turn order; a
// player who is out has none.
export function locomotiveBoxes(state: PanelState): LocomotiveBox[] {
    const playing = state.turnManager.turnOrder.filter((id) => !state.out.includes(id))
    return ACTION_SPACES.map((space) => ({
        space,
        playerIds: playing.filter((id) => state.getPlayerState(id).lastAction === space)
    }))
}

// A box's locomotive at its place, its top left: three a row, centred in the box under its label.
export function locomotiveAt(index: number, count: number, box: BoardRect): Point {
    const { width, height, gap, perRow } = PANEL.locomotive
    const row = Math.floor(index / perRow)
    const inRow = Math.min(perRow, count - row * perRow)
    const column = index % perRow
    const rowWidth = inRow * width + (inRow - 1) * gap
    return {
        x: box.x + (box.width - rowWidth) / 2 + column * (width + gap),
        y: box.y + 17 + row * (height + gap)
    }
}

// Where each locomotive stands in the panel a state draws, by player.
export function locomotivePlaces(state: PanelState): Map<string, Point> {
    const panel = panelRect(state.orientExpress !== undefined)
    const places = new Map<string, Point>()
    locomotiveBoxes(state).forEach((box, index) => {
        const rect = actionBoxRect(panel, index)
        box.playerIds.forEach((playerId, place) => {
            places.set(playerId, locomotiveAt(place, box.playerIds.length, rect))
        })
    })
    return places
}

// The build limit's boxes, 3 to 8, at the panel's foot on the right; the marker sits on the
// current one.
export const LIMITS: readonly number[] = [3, 4, 5, 6, 7, 8]

export function limitBoxX(panel: BoardRect, limit: number): number {
    const left =
        panel.x +
        panel.width -
        PANEL.padding -
        LIMITS.length * PANEL.limitBox -
        (LIMITS.length - 1) * PANEL.limitGap
    return left + LIMITS.indexOf(limit) * (PANEL.limitBox + PANEL.limitGap)
}
