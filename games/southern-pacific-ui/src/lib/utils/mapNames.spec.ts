import { describe, expect, it } from 'vitest'
import { RailroadId } from '@tabletop/southern-pacific'
import { linkName, railroadShortName } from './mapNames.js'

describe('names on the table', () => {
    it('names a link by its two cities, joined by an en dash, in the map’s order', () => {
        expect(linkName('beaumont~lake-charles')).toBe('Beaumont–Lake Charles')
        expect(linkName('mcalester~paris')).toBe('McAlester–Paris')
    })

    it('names a railroad by its initials', () => {
        expect(railroadShortName(RailroadId.TP)).toBe('T&P')
        expect(railroadShortName(RailroadId.GHH)).toBe('GH&H')
    })
})
