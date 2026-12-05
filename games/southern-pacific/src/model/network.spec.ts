import { describe, expect, it } from 'vitest'
import { SpMap } from '../maps/map.js'
import { RailroadId, type CityDefinition, type LinkDefinition } from '../maps/types.js'
import { RAILROAD_ORDER } from './railroads.js'
import type { BuiltLink } from './railroadState.js'
import { cityRailroadCount, cityIncome, railroadIncome, railroadIncomes } from './income.js'
import {
    buildableLinks,
    buyableLinks,
    cubesLeft,
    homeLinks,
    railroadReach,
    saleKeepsConnected,
    type TrackState
} from './track.js'

function city(id: string): CityDefinition {
    return { id, name: id, x: 0, y: 0 }
}

function link(a: string, b: string): LinkDefinition {
    const [first, second] = [a, b].sort()
    return { id: `${first}~${second}`, ends: [first, second] }
}

function built(railroadId: RailroadId, a: string, b: string): BuiltLink {
    return { railroadId, linkId: link(a, b).id }
}

// A small board around the rulebook's examples. The homes of the railroads the examples leave
// out are cities no link reaches, so they change no city's railroad count.
const EXAMPLES = new SpMap({
    cities: [
        'beaumont',
        'houston',
        'nacogdoches',
        'cleveland',
        'mcalester',
        'oklahoma-city',
        'acme',
        'plainview',
        'sherman',
        'paris',
        'marshall',
        'fort-smith',
        'galveston'
    ].map(city),
    links: [
        link('beaumont', 'houston'),
        link('beaumont', 'nacogdoches'),
        link('beaumont', 'cleveland'),
        link('mcalester', 'oklahoma-city'),
        link('oklahoma-city', 'acme'),
        link('acme', 'plainview'),
        link('mcalester', 'sherman'),
        link('paris', 'sherman'),
        link('mcalester', 'paris')
    ],
    homes: {
        [RailroadId.SP]: 'beaumont',
        [RailroadId.TP]: 'marshall',
        [RailroadId.MP]: 'paris',
        [RailroadId.MKT]: 'mcalester',
        [RailroadId.SLSF]: 'fort-smith',
        [RailroadId.GHH]: 'galveston'
    }
})

// The Build/Buy example: the MKT runs McAlester–Oklahoma City–Acme; the MP runs
// Paris–Sherman–McAlester.
const BUILD_BUY_EXAMPLE: readonly BuiltLink[] = [
    built(RailroadId.MKT, 'mcalester', 'oklahoma-city'),
    built(RailroadId.MKT, 'oklahoma-city', 'acme'),
    built(RailroadId.MP, 'paris', 'sherman'),
    built(RailroadId.MP, 'mcalester', 'sherman')
]

function onExamples(links: readonly BuiltLink[]): TrackState {
    return { map: EXAMPLES, links }
}

// A line of cities from the MKT's home, long enough to take all fifteen of its cubes.
const LINE_CITIES = Array.from({ length: 18 }, (_, index) => `c${index}`)
const LINE = new SpMap({
    cities: [...LINE_CITIES, 'h-sp', 'h-tp', 'h-mp', 'h-slsf', 'h-ghh'].map(city),
    links: LINE_CITIES.slice(1).map((id, index) => link(LINE_CITIES[index], id)),
    homes: {
        [RailroadId.SP]: 'h-sp',
        [RailroadId.TP]: 'h-tp',
        [RailroadId.MP]: 'h-mp',
        [RailroadId.MKT]: 'c0',
        [RailroadId.SLSF]: 'h-slsf',
        [RailroadId.GHH]: 'h-ghh'
    }
})

function lineLinks(count: number): BuiltLink[] {
    return LINE_CITIES.slice(1, count + 1).map((id, index) =>
        built(RailroadId.MKT, LINE_CITIES[index], id)
    )
}

describe('reach (rules interpretations: what a railroad reaches)', () => {
    it('is the home city alone before the railroad has any link', () => {
        expect([...railroadReach(onExamples([]), RailroadId.SP)]).toEqual(['beaumont'])
    })

    it('is the home city and every city at either end of the railroad’s links', () => {
        expect([...railroadReach(onExamples(BUILD_BUY_EXAMPLE), RailroadId.MKT)].sort()).toEqual([
            'acme',
            'mcalester',
            'oklahoma-city'
        ])
        expect([...railroadReach(onExamples(BUILD_BUY_EXAMPLE), RailroadId.MP)].sort()).toEqual([
            'mcalester',
            'paris',
            'sherman'
        ])
    })

    it('counts a home city toward that city’s railroad count for other railroads', () => {
        const state = onExamples([built(RailroadId.MP, 'mcalester', 'paris')])
        expect(cityRailroadCount(state, 'mcalester')).toBe(2)
        expect(cityRailroadCount(state, 'oklahoma-city')).toBe(0)
    })
})

describe('income: each city pays each railroad reaching it $3, $2 or $1 by how many reach it', () => {
    it('is $3 for every railroad at setup, from its home city alone', () => {
        expect(railroadIncomes(onExamples([]))).toEqual(
            RAILROAD_ORDER.map((railroadId) => ({ railroadId, income: 3 }))
        )
    })

    it('takes the SP from $3 to $6 when it builds Beaumont–Houston (initial auction example)', () => {
        expect(railroadIncome(onExamples([]), RailroadId.SP)).toBe(3)
        expect(
            railroadIncome(onExamples([built(RailroadId.SP, 'beaumont', 'houston')]), RailroadId.SP)
        ).toBe(6)
    })

    it('follows the Build/Buy example: MKT $8, then $11 after building Acme–Plainview, then $14 after buying McAlester–Sherman; MP $8, then $5 (rules interpretations: income follows the rule)', () => {
        const before = onExamples(BUILD_BUY_EXAMPLE)
        expect(railroadIncome(before, RailroadId.MKT)).toBe(8)
        expect(railroadIncome(before, RailroadId.MP)).toBe(8)

        const afterBuild = onExamples([
            ...BUILD_BUY_EXAMPLE,
            built(RailroadId.MKT, 'acme', 'plainview')
        ])
        expect(railroadIncome(afterBuild, RailroadId.MKT)).toBe(11)
        expect(railroadIncome(afterBuild, RailroadId.MP)).toBe(8)

        const afterBuy = onExamples(
            afterBuild.links.map((entry) =>
                entry.linkId === link('mcalester', 'sherman').id
                    ? { ...entry, railroadId: RailroadId.MKT }
                    : entry
            )
        )
        expect(railroadIncome(afterBuy, RailroadId.MKT)).toBe(14)
        expect(railroadIncome(afterBuy, RailroadId.MP)).toBe(5)
    })

    it('pays $1 to each of three railroads reaching one city', () => {
        const state = onExamples([
            built(RailroadId.MP, 'mcalester', 'paris'),
            built(RailroadId.SP, 'mcalester', 'oklahoma-city')
        ])
        expect(cityRailroadCount(state, 'mcalester')).toBe(3)
        expect(cityIncome(state, 'mcalester')).toBe(1)
        expect(cityIncome(state, 'oklahoma-city')).toBe(3)
        expect(cityIncome(state, 'sherman')).toBe(0)
    })

    it('is recomputed for every railroad: one railroad’s build lowers another’s', () => {
        expect(railroadIncomes(onExamples([built(RailroadId.MP, 'mcalester', 'paris')]))).toEqual([
            { railroadId: RailroadId.SP, income: 3 },
            { railroadId: RailroadId.TP, income: 3 },
            { railroadId: RailroadId.MP, income: 5 },
            { railroadId: RailroadId.MKT, income: 2 },
            { railroadId: RailroadId.SLSF, income: 3 },
            { railroadId: RailroadId.GHH, income: 3 }
        ])
    })
})

describe('track cubes', () => {
    it('leave fifteen less the links the railroad owns', () => {
        expect(cubesLeft({ map: LINE, links: [] }, RailroadId.MKT)).toBe(15)
        expect(cubesLeft({ map: LINE, links: lineLinks(4) }, RailroadId.MKT)).toBe(11)
        expect(cubesLeft({ map: LINE, links: lineLinks(15) }, RailroadId.MKT)).toBe(0)
    })
})

describe('building (rules interpretations: build cost)', () => {
    it('targets free links that touch a city the railroad reaches', () => {
        const state = onExamples(BUILD_BUY_EXAMPLE)
        expect(buildableLinks(state, RailroadId.MKT, 5).sort()).toEqual([
            link('acme', 'plainview').id,
            link('mcalester', 'paris').id
        ])
    })

    it('targets links out of the home city before the railroad has any link', () => {
        expect(buildableLinks(onExamples([]), RailroadId.SP, 5).sort()).toEqual([
            link('beaumont', 'cleveland').id,
            link('beaumont', 'houston').id,
            link('beaumont', 'nacogdoches').id
        ])
    })

    it('needs $5 in the treasury', () => {
        expect(buildableLinks(onExamples([]), RailroadId.SP, 4)).toEqual([])
        expect(buildableLinks(onExamples([]), RailroadId.SP, 5)).toHaveLength(3)
    })

    it('needs a track cube left', () => {
        expect(buildableLinks({ map: LINE, links: lineLinks(14) }, RailroadId.MKT, 5)).toEqual([
            link('c14', 'c15').id
        ])
        expect(buildableLinks({ map: LINE, links: lineLinks(15) }, RailroadId.MKT, 5)).toEqual([])
    })

    it('offers the free first link from the free links out of the home city (rules interpretations: the free first link)', () => {
        const state = onExamples([built(RailroadId.SP, 'beaumont', 'houston')])
        expect(homeLinks(state, RailroadId.SP).sort()).toEqual([
            link('beaumont', 'cleveland').id,
            link('beaumont', 'nacogdoches').id
        ])
        expect(homeLinks(onExamples(BUILD_BUY_EXAMPLE), RailroadId.MKT)).toEqual([
            link('mcalester', 'paris').id
        ])
    })
})

describe('buying (rules interpretations: sale connectivity)', () => {
    it('targets other railroads’ links that touch a city the railroad reaches', () => {
        expect(buyableLinks(onExamples(BUILD_BUY_EXAMPLE), RailroadId.MKT)).toEqual([
            link('mcalester', 'sherman').id
        ])
    })

    it('never targets a free link or the railroad’s own', () => {
        const targets = buyableLinks(onExamples(BUILD_BUY_EXAMPLE), RailroadId.MKT)
        expect(targets).not.toContain(link('acme', 'plainview').id)
        expect(targets).not.toContain(link('oklahoma-city', 'acme').id)
    })

    it('needs a track cube left', () => {
        const state: TrackState = {
            map: LINE,
            links: [...lineLinks(15), built(RailroadId.SP, 'c15', 'c16')]
        }
        expect(buyableLinks(state, RailroadId.MKT)).toEqual([])
        expect(buyableLinks({ ...state, links: state.links.slice(1) }, RailroadId.MKT)).toEqual([
            link('c15', 'c16').id
        ])
    })

    it('leaves out a link whose sale would cut the seller’s other links off from its home', () => {
        const state = onExamples([
            built(RailroadId.MP, 'paris', 'mcalester'),
            built(RailroadId.MP, 'mcalester', 'oklahoma-city'),
            built(RailroadId.MKT, 'mcalester', 'sherman')
        ])
        expect(buyableLinks(state, RailroadId.MKT)).toEqual([link('mcalester', 'oklahoma-city').id])
    })
})

describe('sale connectivity: after a sale every remaining link of the seller connects to its home through its own links', () => {
    it('refuses a sale that cuts off the seller’s other links', () => {
        const state = onExamples([
            built(RailroadId.MP, 'paris', 'mcalester'),
            built(RailroadId.MP, 'mcalester', 'oklahoma-city')
        ])
        expect(saleKeepsConnected(state, link('mcalester', 'paris').id)).toBe(false)
    })

    it('allows selling a link at the far end of the seller’s track', () => {
        const state = onExamples([
            built(RailroadId.MP, 'paris', 'mcalester'),
            built(RailroadId.MP, 'mcalester', 'oklahoma-city')
        ])
        expect(saleKeepsConnected(state, link('mcalester', 'oklahoma-city').id)).toBe(true)
    })

    it('allows selling the seller’s last link', () => {
        const state = onExamples([built(RailroadId.MP, 'paris', 'mcalester')])
        expect(saleKeepsConnected(state, link('mcalester', 'paris').id)).toBe(true)
    })

    it('allows a sale whose remaining links still meet the home by another way', () => {
        const state = onExamples([
            built(RailroadId.MP, 'paris', 'sherman'),
            built(RailroadId.MP, 'mcalester', 'sherman'),
            built(RailroadId.MP, 'mcalester', 'paris')
        ])
        expect(saleKeepsConnected(state, link('paris', 'sherman').id)).toBe(true)
    })
})
