import { describe, expect, it } from 'vitest'
import { FIXTURE_MAP, FX, trackOf } from '../testing/fixtureMap.js'
import { buildPrice } from './price.js'

describe('the price of a build (building track, cost by count and surcharges)', () => {
    it('charges the table price by cube count', () => {
        expect(buildPrice(FIXTURE_MAP, [], [FX.plainAlbaBrena])).toBe(3)
        expect(buildPrice(FIXTURE_MAP, [], [FX.alba, FX.plainAlbaBrena, FX.brena])).toBe(12)
        expect(
            buildPrice(FIXTURE_MAP, [], [FX.elm, FX.plainWest, FX.trieste, FX.plainNorthWest])
        ).toBe(18)
    })

    it('adds $1 a cube in a hills hex', () => {
        expect(buildPrice(FIXTURE_MAP, [], [FX.hillsBrenaCorvo])).toBe(4)
    })

    it('adds $2 a cube in a mountain hex', () => {
        expect(buildPrice(FIXTURE_MAP, [], [FX.mountain])).toBe(5)
    })

    it('adds $1 a cube in a hex that already holds a cube', () => {
        expect(buildPrice(FIXTURE_MAP, trackOf([FX.brena, 'rhys']), [FX.brena])).toBe(4)
    })

    it('stacks the surcharges: a second cube in a hills hex costs $2 over the table (rules-interpretations.md, Surcharges add up)', () => {
        expect(
            buildPrice(FIXTURE_MAP, trackOf([FX.hillsBrenaCorvo, 'rhys']), [FX.hillsBrenaCorvo])
        ).toBe(5)
    })

    it('adds each cube’s surcharges to the price of the whole build', () => {
        const track = trackOf([FX.plainAlbaBrena, 'rhys'])
        expect(
            buildPrice(FIXTURE_MAP, track, [
                FX.alba,
                FX.plainAlbaBrena,
                FX.brena,
                FX.hillsBrenaCorvo
            ])
        ).toBe(18 + 1 + 1)
    })

    it('charges Trieste’s occupied surcharge once, however many cubes it holds (rules-interpretations.md, Trieste)', () => {
        const track = trackOf([FX.trieste, 'rhys'], [FX.trieste, 'ann'], [FX.trieste, 'tovah'])
        expect(buildPrice(FIXTURE_MAP, track, [FX.trieste])).toBe(4)
    })

    it('charges nothing for an Istanbul Approach cube, even in an occupied hex (rules-interpretations.md, Starting in an Istanbul Approach)', () => {
        expect(buildPrice(FIXTURE_MAP, [], [FX.approachWest])).toBe(0)
        expect(buildPrice(FIXTURE_MAP, trackOf([FX.approachWest, 'rhys']), [FX.approachWest])).toBe(
            0
        )
    })
})
