import { describe, expect, it } from 'vitest'
import { SP_MAP } from '@tabletop/southern-pacific'
import { cityLabels, labelBox, LABEL_SPOTS, type CityLabel } from './mapLabels.js'
import { CITY_MARK_RADIUS, LINK_BOX_HALF, linkMidpoint, type Rect } from './boardLayout.js'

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
