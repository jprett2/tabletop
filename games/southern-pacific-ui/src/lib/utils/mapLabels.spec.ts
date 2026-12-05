import { describe, expect, it } from 'vitest'
import {
    BUILDS_PER_OPERATION,
    BUYS_PER_OPERATION,
    LINK_COST,
    MachineState,
    RAILROAD_ORDER,
    SP_MAP,
    type HydratedSpGameState
} from '@tabletop/southern-pacific'
import { EVEN, LAYS_TRACK, SELLS_SHARES, isOver, tableWhere } from '$lib/testing/scriptedSeats.js'
import { cityLabels, labelBox, LABEL_SPOTS, pickLayout, type CityLabel } from './mapLabels.js'
import {
    CITY_MARK_RADIUS,
    LINK_BOX_HALF,
    linkMidpoint,
    ringBoxes,
    tagBox,
    TagSide,
    type PlacedRing,
    type Rect,
    type Ring
} from './boardLayout.js'

function overlaps(a: Rect, b: Rect): boolean {
    return (
        a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
    )
}

function cityMark(cityId: string): Rect {
    const city = SP_MAP.city(cityId)
    return {
        x: city.x - CITY_MARK_RADIUS,
        y: city.y - CITY_MARK_RADIUS,
        width: 2 * CITY_MARK_RADIUS,
        height: 2 * CITY_MARK_RADIUS
    }
}

function linkBox(linkId: string): Rect {
    const middle = linkMidpoint(linkId)
    return {
        x: middle.x - LINK_BOX_HALF,
        y: middle.y - LINK_BOX_HALF,
        width: 2 * LINK_BOX_HALF,
        height: 2 * LINK_BOX_HALF
    }
}

const labels = cityLabels()

function boxesTouched(label: CityLabel): number {
    const box = labelBox(label)
    return SP_MAP.links.filter((link) => overlaps(box, linkBox(link.id))).length
}

describe('city names', () => {
    it('names every city once', () => {
        expect(labels.map((label) => label.cityId).toSorted()).toEqual(
            SP_MAP.cities.map((city) => city.id).toSorted()
        )
    })

    it('never sets a name on another name or on any city’s mark', () => {
        const clashes = labels.flatMap((label, i) => {
            const box = labelBox(label)
            const names = labels
                .slice(i + 1)
                .filter((other) => overlaps(box, labelBox(other)))
                .map((other) => `${label.cityId} on ${other.cityId}'s name`)
            const marks = SP_MAP.cities
                .filter((city) => overlaps(box, cityMark(city.id)))
                .map((city) => `${label.cityId} on ${city.id}`)
            return [...names, ...marks]
        })
        expect(clashes).toEqual([])
    })

    it('takes, for each name, a spot touching no more link boxes than any other spot left free', () => {
        const worse = labels.filter((label, i) => {
            const placedBefore = labels.slice(0, i).map(labelBox)
            const free = LABEL_SPOTS.map((spot) => ({ ...label, spot })).filter((candidate) => {
                const box = labelBox(candidate)
                return (
                    !placedBefore.some((placed) => overlaps(box, placed)) &&
                    !SP_MAP.cities.some((city) => overlaps(box, cityMark(city.id)))
                )
            })
            return free.some((candidate) => boxesTouched(candidate) < boxesTouched(label))
        })
        expect(worse.map((label) => label.cityId)).toEqual([])
    })

    it('places the names the same way every time', () => {
        expect(cityLabels()).toEqual(labels)
    })
})

// The rings a seat sees at a position: the free first links, or the links to build and to buy.
function ringsAt(state: HydratedSpGameState): Ring[] {
    if (state.machineState === MachineState.FreeBuild) {
        const railroadId = state.latestInitialAuctionRailroadId()
        return railroadId
            ? state.homeLinks(railroadId).map((linkId) => ({ linkId, tag: 'Free' }))
            : []
    }
    const operation = state.operation
    if (state.machineState !== MachineState.BuildingTrack || !operation) return []
    const { railroadId, built, bought } = operation
    const builds = built < BUILDS_PER_OPERATION ? state.buildableLinks(railroadId) : []
    const buys = bought < BUYS_PER_OPERATION ? state.buyableLinks(railroadId) : []
    return [
        ...builds.map((linkId) => ({ linkId, tag: `$${LINK_COST}` })),
        ...buys.map((linkId) => ({ linkId, tag: 'Buy' }))
    ]
}

// Every set of rings the seats saw in seeded games played to their end, and every link out of
// each home city ringed "Free".
function ringSets(): Ring[][] {
    const sets = new Map<string, Ring[]>()
    const keep = (rings: Ring[]) => {
        if (rings.length > 0) sets.set(rings.map((ring) => ring.linkId).join(' '), rings)
    }
    for (const railroadId of RAILROAD_ORDER) {
        const home = SP_MAP.home(railroadId)
        keep(
            SP_MAP.links
                .filter((link) => link.ends.includes(home))
                .map((link) => ({ linkId: link.id, tag: 'Free' }))
        )
    }
    for (const lean of [EVEN, LAYS_TRACK, SELLS_SHARES]) {
        tableWhere((table, state) => {
            keep(ringsAt(state))
            return isOver(table)
        }, lean)
    }
    return [...sets.values()]
}

describe('city names in a pick step', () => {
    const sets = ringSets()
    const layouts = sets.map((rings) => ({ rings, layout: pickLayout(rings) }))
    const named = (rings: readonly Ring[]) =>
        rings.map((ring) => `${ring.linkId} ${ring.tag}`).join(', ')

    it('leaves every name where it is when nothing is ringed', () => {
        const around = pickLayout([]).labels
        expect(around.map(({ lifted: _lifted, ...label }) => label)).toEqual(labels)
        expect(around.filter((label) => label.lifted)).toEqual([])
    })

    it('moves only a name that a ring or its tag covers', () => {
        const needless = layouts.flatMap(({ layout }) => {
            const boxes = layout.rings.flatMap(ringBoxes)
            return layout.labels
                .filter((label, i) => label.spot !== labels[i]?.spot || label.lifted)
                .filter((label) => {
                    const before = labels.find((other) => other.cityId === label.cityId)
                    return !before || !boxes.some((box) => overlaps(labelBox(before), box))
                })
                .map((label) => label.cityId)
        })
        expect(needless).toEqual([])
    })

    it('covers no name with a ring or a tag, in any pick step of seeded games', () => {
        expect(sets.length).toBeGreaterThan(50)
        const covered = layouts.flatMap(({ layout }) => {
            const boxes = layout.rings.flatMap(ringBoxes)
            return layout.labels
                .filter(
                    (label) => !label.lifted && boxes.some((box) => overlaps(labelBox(label), box))
                )
                .map((label) => label.cityId)
        })
        expect(covered).toEqual([])
    })

    it('lays no name, lifted or not, over any ring’s tag, in any pick step of seeded games', () => {
        const overTags = layouts.flatMap(({ rings, layout }) => {
            const tags = layout.rings.map(tagBox)
            return layout.labels
                .filter((label) => tags.some((tag) => overlaps(labelBox(label), tag)))
                .map((label) => `${label.cityId} in ${named(rings)}`)
        })
        expect(overTags).toEqual([])
    })

    // A tag less a unit all round: its figure sits inside 4 units of padding.
    function figure(ring: PlacedRing): Rect {
        const tag = tagBox(ring)
        return { x: tag.x + 1, y: tag.y + 1, width: tag.width - 2, height: tag.height - 2 }
    }

    it('moves some tags off their rings’ tops', () => {
        const moved = layouts.flatMap(({ layout }) =>
            layout.rings.filter((ring) => ring.tagSide !== TagSide.Above)
        )
        expect(moved.length).toBeGreaterThan(0)
    })

    it('lays no tag on another ring’s tag past its padding, in any pick step of seeded games', () => {
        const clashes = layouts.flatMap(({ rings, layout }) =>
            layout.rings.flatMap((ring, i) => {
                const box = figure(ring)
                return layout.rings
                    .filter((other, j) => j > i && overlaps(box, tagBox(other)))
                    .map((other) => `${ring.linkId}'s tag on ${other.linkId}'s in ${named(rings)}`)
            })
        )
        expect(clashes).toEqual([])
    })

    it('moves a tag off its ring’s top only where it runs onto no other ring or city past its padding', () => {
        const clashes = layouts.flatMap(({ rings, layout }) =>
            layout.rings.flatMap((ring, i) => {
                if (ring.tagSide === TagSide.Above) return []
                const box = figure(ring)
                return [
                    ...layout.rings
                        .filter((other, j) => j !== i)
                        .filter((other) => ringBoxes(other).some((part) => overlaps(box, part)))
                        .map((other) => other.linkId),
                    ...SP_MAP.cities
                        .filter((city) => overlaps(box, cityMark(city.id)))
                        .map((city) => city.id)
                ].map((clash) => `${ring.linkId}'s tag on ${clash} in ${named(rings)}`)
            })
        )
        expect(clashes).toEqual([])
    })

    it('keeps every name clear of every other name and every city’s mark', () => {
        const clashes = layouts.flatMap(({ layout }) => {
            const around = layout.labels
            return around.flatMap((label, i) => {
                const box = labelBox(label)
                return [
                    ...around
                        .slice(i + 1)
                        .filter((other) => overlaps(box, labelBox(other)))
                        .map((other) => `${label.cityId} on ${other.cityId}'s name`),
                    ...SP_MAP.cities
                        .filter((city) => overlaps(box, cityMark(city.id)))
                        .map((city) => `${label.cityId} on ${city.id}`)
                ]
            })
        })
        expect(clashes).toEqual([])
    })
})
