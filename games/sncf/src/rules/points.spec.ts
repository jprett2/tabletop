import { describe, expect, it } from 'vitest'
import { BoardMap } from '../data/boardMap.js'
import {
    AUBE_HEX,
    BRIE_HEX,
    CAUX_HEX,
    ELBE_HEX,
    FIXTURE_MAP,
    FIXTURE_MARSEILLE_HEX,
    FIXTURE_PARIS_HEX,
    FIXTURE_SUBURB_HEXES,
    GERMANY_FIXTURE_BERLIN_HEX,
    GERMANY_FIXTURE_MAP,
    ISAR_HEX,
    MAIN_HEX,
    SAALE_HEX
} from '../testing/fixtureMap.js'
import { pointsForEntering } from './points.js'

const france = new BoardMap(FIXTURE_MAP)
const germany = new BoardMap(GERMANY_FIXTURE_MAP)

describe('points gained on entering a hex (Build Railroad Track)', () => {
    it('scores a France city by its colour: yellow 1, purple 2, red 3, Marseille 4', () => {
        expect(pointsForEntering(france, AUBE_HEX)).toBe(1)
        expect(pointsForEntering(france, BRIE_HEX)).toBe(2)
        expect(pointsForEntering(france, CAUX_HEX)).toBe(3)
        expect(pointsForEntering(france, FIXTURE_MARSEILLE_HEX)).toBe(4)
    })

    it('scores a Germany city by its colour: yellow 1, purple 2, red 3, blue 4 and Berlin 8', () => {
        expect(pointsForEntering(germany, ISAR_HEX)).toBe(1)
        expect(pointsForEntering(germany, MAIN_HEX)).toBe(2)
        expect(pointsForEntering(germany, SAALE_HEX)).toBe(3)
        expect(pointsForEntering(germany, ELBE_HEX)).toBe(4)
        expect(pointsForEntering(germany, GERMANY_FIXTURE_BERLIN_HEX)).toBe(8)
    })

    it('scores nothing for a rural hex, a suburb or Paris (rules-interpretations: Capacity, Paris is closed)', () => {
        expect(pointsForEntering(france, 'hex.fr.0-0')).toBe(0)
        expect(pointsForEntering(france, FIXTURE_SUBURB_HEXES[0])).toBe(0)
        expect(pointsForEntering(france, FIXTURE_PARIS_HEX)).toBe(0)
        expect(pointsForEntering(germany, 'hex.de.1-1')).toBe(0)
    })
})
