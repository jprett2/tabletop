import { describe, expect, it } from 'vitest'
import { FIXTURE_MAP, FX, trackOf } from '../testing/fixtureMap.js'
import { buildPrice } from './price.js'

describe('the price of a build (building track, cost by count and surcharges)', () => {
    it('charges the table price by cube count', () => {
        expect(buildPrice(FIXTURE_MAP, [], [FX.plainAlbaBrena])).toBe(3)
        expect(buildPrice(FIXTURE_MAP, [], [FX.alba, FX.plainAlbaBrena, FX.brena])).toBe(12)
        expect(
            buildPrice(FIXTURE_MAP, [], [FX.elm, FX.plainWest, FX.lisbon, FX.plainNorthWest])
        ).toBe(18)
    })

    it('adds $1 a cube in a hills hex', () => {
        expect(buildPrice(FIXTURE_MAP, [], [FX.hillsBrenaCorvo])).toBe(4)
    })

    it('adds $1 a cube in a river hex', () => {
        expect(buildPrice(FIXTURE_MAP, [], [FX.river])).toBe(4)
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

    it('charges an outer Madrid cube the table price, with no surcharge of its own (rules-interpretations.md, Madrid)', () => {
        expect(buildPrice(FIXTURE_MAP, [], [FX.corvo, FX.outerNorthWest])).toBe(7)
    })
})
