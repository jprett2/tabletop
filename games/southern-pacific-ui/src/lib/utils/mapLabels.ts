import { mapTextWidth } from '$lib/fonts/mapMetrics.js'
import { SP_MAP } from '@tabletop/southern-pacific'
import {
    CITY_MARK_RADIUS,
    LINK_BOX_HALF,
    linkMidpoint,
    ringBoxes,
    tagBox,
    TAG_SIDES,
    TagSide,
    type PlacedRing,
    type Rect,
    type Ring
} from './boardLayout.js'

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

// A name in the map's face at 13 units: its width from the face's own advances, and the text's
// reach above and below its baseline, with a little room for its halo.
export const NAME_SIZE = 13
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
    const width = mapTextWidth(placed.name, NAME_SIZE) + 2 * HALO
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

// Whether two boxes share more than `margin` units each way.
function overlaps(a: Rect, b: Rect, margin = 0): boolean {
    return (
        a.x + margin < b.x + b.width &&
        b.x + margin < a.x + a.width &&
        a.y + margin < b.y + b.height &&
        b.y + margin < a.y + a.height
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

// A name as a pick step draws it: `lifted` when no spot round its city is clear of the rings'
// squares, so it is drawn over them. A name never lies on a tag: the tag says what the ring does.
export type MapLabel = CityLabel & { lifted: boolean }

// A pick step's map: the names, and the rings with the side of each one its tag sits on.
export type PickLayout = { labels: MapLabel[]; rings: PlacedRing[] }

type Spot = { label: CityLabel; box: Rect; squares: number; tags: number; touched: number }

// Fewer squares met, then fewer tags, then fewer link boxes touched; the earlier spot on a tie.
function bySpot(a: Spot, b: Spot): number {
    return a.squares - b.squares || a.tags - b.tags || a.touched - b.touched
}

// The names with these rings on the map. A name a ring's square or tag covers moves, in the
// order the names were placed, to the spot clear of every city mark, other name and tag that
// the fewest squares cover, then touching the fewest link boxes; it is lifted (drawn over the
// squares) when that spot meets a square. `stuck` holds, for each name no spot keeps clear of
// the tags, the spots it could take in that order; meanwhile it takes the first of them.
function namesAround(rings: readonly PlacedRing[]): { labels: MapLabel[]; stuck: Spot[][] } {
    const squares = rings.map((ring) => ringBoxes(ring)[0])
    const tags = rings.map(tagBox)
    const count = (boxes: readonly Rect[], box: Rect) =>
        boxes.filter((other) => overlaps(box, other)).length
    const labels: MapLabel[] = CITY_LABELS.map((label) => ({ ...label, lifted: false }))
    const stuck: Spot[][] = []
    for (const [index, label] of labels.entries()) {
        const box = labelBox(label)
        if (count(squares, box) === 0 && count(tags, box) === 0) {
            continue
        }
        const others = labels.filter((_other, i) => i !== index).map(labelBox)
        const spots = LABEL_SPOTS.map((spot): CityLabel => ({ ...label, spot }))
            .map((candidate) => ({ candidate, box: labelBox(candidate) }))
            .filter(
                ({ box }) =>
                    !others.some((other) => overlaps(box, other)) &&
                    !CITY_MARKS.some((mark) => overlaps(box, mark))
            )
            .map(({ candidate, box }): Spot => ({
                label: candidate,
                box,
                squares: count(squares, box),
                tags: count(tags, box),
                touched: count(LINK_BOXES, box)
            }))
            .toSorted(bySpot)
        const clear = spots.filter((spot) => spot.tags === 0)
        if (clear.length === 0) {
            stuck.push(spots)
        }
        // The name's own spot is always free of other names and marks, so there is a spot.
        const best = clear[0] ?? spots[0]
        if (best) {
            labels[index] = { ...best.label, lifted: best.squares > 0 || best.tags > 0 }
        }
    }
    return { labels, stuck }
}

// How far a moved tag may run onto a city's mark or another ring: less than the 4 units of
// padding either side of its figure, so its figure stays whole.
const TAG_GRAZE = 1

// The rings with every tag the spot lies on moved off its ring's top, when each such tag is
// still there and some other side takes it clear of the spot, every city mark and every other
// ring's square and tag: the first such side in TAG_SIDES that also keeps clear of the names,
// else the first that does not.
function turnedFor(
    spot: Spot,
    rings: readonly PlacedRing[],
    names: readonly Rect[]
): PlacedRing[] | undefined {
    const onSpot = rings.map((ring) => overlaps(spot.box, tagBox(ring)))
    if (rings.some((ring, i) => onSpot[i] && ring.tagSide !== TagSide.Above)) {
        return undefined
    }
    const turned = [...rings]
    const moved = new Set<number>()
    for (const [i, ring] of rings.entries()) {
        if (!onSpot[i]) continue
        // A tag still to move is not in the way; one already moved is, where it went. A tag may
        // graze a mark or another ring by TAG_GRAZE, inside its own padding, never the name.
        const lands = (side: TagSide) => {
            const box = tagBox({ ...ring, tagSide: side })
            return (
                !overlaps(box, spot.box) &&
                !CITY_MARKS.some((mark) => overlaps(box, mark, TAG_GRAZE)) &&
                turned.every((other, j) => {
                    if (j === i) return true
                    const [square, tag] = ringBoxes(other)
                    const inWay = !onSpot[j] || moved.has(j)
                    return (
                        !overlaps(box, square, TAG_GRAZE) &&
                        !(inWay && overlaps(box, tag, TAG_GRAZE))
                    )
                })
            )
        }
        const sides = TAG_SIDES.filter((side) => side !== TagSide.Above && lands(side))
        const side =
            sides.find((candidate) => {
                const box = tagBox({ ...ring, tagSide: candidate })
                return !names.some((name) => overlaps(box, name))
            }) ?? sides[0]
        if (!side) return undefined
        turned[i] = { ...ring, tagSide: side }
        moved.add(i)
    }
    return turned
}

// The rings with the first tag still above its ring that lies on another ring's tag moved to
// the first other side clear of every name, city mark and other ring's square and tag, so
// neither tag hides the other's figure.
function uncrowded(rings: readonly PlacedRing[], names: readonly Rect[]): PlacedRing[] | undefined {
    for (const [i, ring] of rings.entries()) {
        if (ring.tagSide !== TagSide.Above) continue
        const others = rings.filter((_other, j) => j !== i)
        const box = tagBox(ring)
        if (!others.some((other) => overlaps(box, tagBox(other), TAG_GRAZE))) continue
        const side = TAG_SIDES.find((candidate) => {
            if (candidate === TagSide.Above) return false
            const moved = tagBox({ ...ring, tagSide: candidate })
            return (
                !names.some((name) => overlaps(moved, name)) &&
                !CITY_MARKS.some((mark) => overlaps(moved, mark, TAG_GRAZE)) &&
                others.every((other) =>
                    ringBoxes(other).every((part) => !overlaps(moved, part, TAG_GRAZE))
                )
            )
        })
        if (side) {
            return rings.map((other, j) => (j === i ? { ...ring, tagSide: side } : other))
        }
    }
    return undefined
}

// The step's map with its rings: every tag above its ring, but where a name has no clear spot
// other than on a tag, that tag moves to another side of its ring and the names are laid again:
// of the moves that would clear some spot of such a name, the one that leaves the fewest such
// names, the first on a tie. Then a tag on another's tag moves off it. A tag once moved stays
// where it went, so this ends.
export function pickLayout(rings: readonly Ring[]): PickLayout {
    let placed: PlacedRing[] = rings.map((ring) => ({ ...ring, tagSide: TagSide.Above }))
    let laid = namesAround(placed)
    for (;;) {
        const { labels, stuck } = laid
        const names = labels.map(labelBox)
        const freeing = stuck
            .flat()
            .flatMap((spot) => {
                const turned = turnedFor(
                    spot,
                    placed,
                    names.filter((_name, i) => labels[i]?.cityId !== spot.label.cityId)
                )
                return turned ? [{ turned, laid: namesAround(turned) }] : []
            })
            .reduce<{ turned: PlacedRing[]; laid: ReturnType<typeof namesAround> } | undefined>(
                (best, candidate) =>
                    best === undefined || candidate.laid.stuck.length < best.laid.stuck.length
                        ? candidate
                        : best,
                undefined
            )
        const turned = freeing?.turned ?? uncrowded(placed, names)
        if (!turned) {
            return { labels, rings: placed }
        }
        placed = turned
        laid = freeing?.laid ?? namesAround(turned)
    }
}
