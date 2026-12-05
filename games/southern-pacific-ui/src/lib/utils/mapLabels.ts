import { SP_MAP } from '@tabletop/southern-pacific'
import { CITY_MARK_RADIUS, LINK_BOX_HALF, linkMidpoint, type Rect } from './boardLayout.js'

// Where a city's name sits round it: right, left, above, below, and the four corners. The order
// is the preference among spots that clear the same number of link boxes.
export enum LabelSpot {
    Right = 'Right',
    Left = 'Left',
    Above = 'Above',
    Below = 'Below',
    AboveRight = 'AboveRight',
    AboveLeft = 'AboveLeft',
    BelowRight = 'BelowRight',
    BelowLeft = 'BelowLeft'
}

export const LABEL_SPOTS: readonly LabelSpot[] = [
    LabelSpot.Right,
    LabelSpot.Left,
    LabelSpot.Above,
    LabelSpot.Below,
    LabelSpot.AboveRight,
    LabelSpot.AboveLeft,
    LabelSpot.BelowRight,
    LabelSpot.BelowLeft
]

export type TextAnchor = 'start' | 'middle' | 'end'

type SpotOffset = { dx: number; dy: number; anchor: TextAnchor }

// Each spot's baseline point from the city's centre, and how the text hangs from it.
const SPOT_OFFSETS: Readonly<Record<LabelSpot, SpotOffset>> = {
    [LabelSpot.Right]: { dx: 14, dy: 4.5, anchor: 'start' },
    [LabelSpot.Left]: { dx: -14, dy: 4.5, anchor: 'end' },
    [LabelSpot.Above]: { dx: 0, dy: -15, anchor: 'middle' },
    [LabelSpot.Below]: { dx: 0, dy: 24, anchor: 'middle' },
    [LabelSpot.AboveRight]: { dx: 10, dy: -12, anchor: 'start' },
    [LabelSpot.AboveLeft]: { dx: -10, dy: -12, anchor: 'end' },
    [LabelSpot.BelowRight]: { dx: 10, dy: 21, anchor: 'start' },
    [LabelSpot.BelowLeft]: { dx: -10, dy: 21, anchor: 'end' }
}

// A name in the condensed face at 13 units: a character's width, and the text's reach above and
// below its baseline, with a little room for its halo.
const CHARACTER_WIDTH = 6.4
const ASCENT = 10.5
const DESCENT = 3.5
const HALO = 1.5

// Cities closer than this crowd each other's names, so the crowded ones are placed first.
const CROWDING_DISTANCE = 70

export type CityLabel = { cityId: string; name: string; spot: LabelSpot }

export type PlacedLabel = CityLabel & { x: number; y: number; anchor: TextAnchor }

export function placeLabel(label: CityLabel): PlacedLabel {
    const city = SP_MAP.city(label.cityId)
    const offset = SPOT_OFFSETS[label.spot]
    return { ...label, x: city.x + offset.dx, y: city.y + offset.dy, anchor: offset.anchor }
}

export function labelBox(label: CityLabel): Rect {
    const placed = placeLabel(label)
    const width = placed.name.length * CHARACTER_WIDTH + 2 * HALO
    const left =
        placed.anchor === 'start'
            ? placed.x - HALO
            : placed.anchor === 'end'
              ? placed.x - width + HALO
              : placed.x - width / 2
    return {
        x: left,
        y: placed.y - ASCENT - HALO,
        width,
        height: ASCENT + DESCENT + 2 * HALO
    }
}

function overlaps(a: Rect, b: Rect): boolean {
    return (
        a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
    )
}

function squareAt(x: number, y: number, half: number): Rect {
    return { x: x - half, y: y - half, width: 2 * half, height: 2 * half }
}

const CITY_MARKS: readonly Rect[] = SP_MAP.cities.map((city) =>
    squareAt(city.x, city.y, CITY_MARK_RADIUS)
)

const LINK_BOXES: readonly Rect[] = SP_MAP.links.map((link) => {
    const middle = linkMidpoint(link.id)
    return squareAt(middle.x, middle.y, LINK_BOX_HALF)
})

function crowding(cityId: string): number {
    const city = SP_MAP.city(cityId)
    return SP_MAP.cities.filter(
        (other) =>
            other.id !== cityId &&
            Math.hypot(other.x - city.x, other.y - city.y) < CROWDING_DISTANCE
    ).length
}

// Every city's name, crowded cities first: each takes the spot clear of every city mark and
// every name already placed that touches the fewest link boxes, the first such spot in
// LABEL_SPOTS breaking a tie. The labels come back in the order they were placed.
export function cityLabels(): CityLabel[] {
    const order = SP_MAP.cities
        .map((city) => ({ city, crowding: crowding(city.id) }))
        .toSorted((a, b) => b.crowding - a.crowding || a.city.id.localeCompare(b.city.id))
    const placed: CityLabel[] = []
    for (const { city } of order) {
        const taken = placed.map(labelBox)
        const candidates = LABEL_SPOTS.map((spot) => ({ cityId: city.id, name: city.name, spot }))
            .map((label) => ({ label, box: labelBox(label) }))
            .filter(
                ({ box }) =>
                    !taken.some((other) => overlaps(box, other)) &&
                    !CITY_MARKS.some((mark) => overlaps(box, mark))
            )
            .map(({ label, box }) => ({
                label,
                touched: LINK_BOXES.filter((linkBox) => overlaps(box, linkBox)).length
            }))
        const best = candidates.reduce<(typeof candidates)[number] | undefined>(
            (chosen, candidate) =>
                chosen === undefined || candidate.touched < chosen.touched ? candidate : chosen,
            undefined
        )
        if (!best) {
            throw new Error(`No spot is free for ${city.name}'s name`)
        }
        placed.push(best.label)
    }
    return placed
}

// Every name, placed once: the map does not change during a game.
export const CITY_LABELS: readonly CityLabel[] = cityLabels()
