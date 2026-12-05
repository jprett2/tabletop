import { describe, expect, it } from 'vitest'
import { RailroadId } from './types.js'
import { SP_MAP } from './map.js'
import { RAILROAD_ORDER } from '../model/railroads.js'

// The map is provisional until the printed board is transcribed; a reviewer checks these counts
// against the board.
const CITY_COUNT = 34
const LINK_COUNT = 62

function slugOf(name: string): string {
    return name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
}

function linkBetween(a: string, b: string): boolean {
    return SP_MAP.links.some((link) => link.ends.includes(a) && link.ends.includes(b))
}

describe('the Southern Pacific map', () => {
    it(`has ${CITY_COUNT} cities and ${LINK_COUNT} track links`, () => {
        expect(SP_MAP.cities).toHaveLength(CITY_COUNT)
        expect(SP_MAP.links).toHaveLength(LINK_COUNT)
    })

    it('has every city the rulebook names', () => {
        for (const name of [
            'Beaumont',
            'Nacogdoches',
            'Cleveland',
            'Houston',
            'McAlester',
            'Oklahoma City',
            'Acme',
            'Plainview',
            'Sherman',
            'Paris'
        ]) {
            expect(SP_MAP.city(slugOf(name)).name).toBe(name)
        }
    })

    it('starts the SP at Beaumont, as the rulebook says', () => {
        expect(SP_MAP.home(RailroadId.SP)).toBe('beaumont')
    })

    it('holds the rulebook examples: Beaumont links to Nacogdoches, Cleveland and Houston', () => {
        expect(linkBetween('beaumont', 'nacogdoches')).toBe(true)
        expect(linkBetween('beaumont', 'cleveland')).toBe(true)
        expect(linkBetween('beaumont', 'houston')).toBe(true)
    })

    it('holds the rulebook examples: McAlester–Oklahoma City, Oklahoma City–Acme, Acme–Plainview, McAlester–Sherman and Paris–Sherman', () => {
        expect(linkBetween('mcalester', 'oklahoma-city')).toBe(true)
        expect(linkBetween('oklahoma-city', 'acme')).toBe(true)
        expect(linkBetween('acme', 'plainview')).toBe(true)
        expect(linkBetween('mcalester', 'sherman')).toBe(true)
        expect(linkBetween('paris', 'sherman')).toBe(true)
    })

    it('gives every railroad a home city with at least one link', () => {
        for (const railroadId of RAILROAD_ORDER) {
            expect(SP_MAP.linksAt(SP_MAP.home(railroadId)).length).toBeGreaterThan(0)
        }
    })

    it('gives the six railroads six different home cities', () => {
        expect(new Set(RAILROAD_ORDER.map((id) => SP_MAP.home(id))).size).toBe(6)
    })

    it('names each city by a slug of its printed name', () => {
        for (const city of SP_MAP.cities) {
            expect(city.id).toBe(slugOf(city.name))
        }
    })

    it('joins two different known cities with each link, at most one link per pair, named by its ends', () => {
        const pairs = new Set<string>()
        for (const link of SP_MAP.links) {
            const [a, b] = link.ends
            expect(a).not.toBe(b)
            expect(SP_MAP.city(a).id).toBe(a)
            expect(SP_MAP.city(b).id).toBe(b)
            const pair = [a, b].sort().join('~')
            expect(link.id).toBe(pair)
            expect(pairs.has(pair)).toBe(false)
            pairs.add(pair)
        }
    })

    it('is connected: every city can be reached from Beaumont', () => {
        const reached = new Set(['beaumont'])
        const frontier = ['beaumont']
        for (let city = frontier.pop(); city !== undefined; city = frontier.pop()) {
            for (const link of SP_MAP.linksAt(city)) {
                const next = SP_MAP.otherEnd(link, city)
                if (!reached.has(next)) {
                    reached.add(next)
                    frontier.push(next)
                }
            }
        }
        expect(reached.size).toBe(CITY_COUNT)
    })
})
