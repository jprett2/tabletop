import { describe, expect, it } from 'vitest'
import { ActionSpace, type BuildAction } from '../data/actionSpaces.js'
import type { HexId } from '../data/hexes.js'
import type { TrackCube } from '../model/gameState.js'
import { FIXTURE_MAP, FX } from '../testing/fixtureMap.js'
import { stateWith } from '../testing/fixtures.js'
import {
    buildSituation,
    classifyBuild,
    judgeBuild,
    legalNextHexes,
    nextHexRefusal,
    type BuildSituation
} from './build.js'

const { Start, Expand, Merge } = ActionSpace

function trackOf(...placements: [HexId, string][]): TrackCube[] {
    return placements.map(([hexId, playerId], index) => ({ hexId, playerId, order: index + 1 }))
}

// Dana builds on the fixture board: build limit 3, a full supply, no cash and no loans unless
// the spec says otherwise.
function dana(overrides: Partial<BuildSituation> = {}): BuildSituation {
    return {
        map: FIXTURE_MAP,
        track: [],
        buildLimit: 3,
        playerId: 'dana',
        supply: 29,
        cash: 0,
        loans: 0,
        ...overrides
    }
}

function refusal(situation: BuildSituation, action: BuildAction, hexIds: HexId[]) {
    const verdict = judgeBuild(situation, action, hexIds)
    return verdict.legal ? undefined : verdict.reason
}

describe('Start (rules-interpretations.md, Start)', () => {
    it('builds a new railway joining two urban hexes, priced with the loans to pay for it', () => {
        expect(judgeBuild(dana(), Start, [FX.alba, FX.plainAlbaBrena, FX.brena])).toEqual({
            legal: true,
            price: 12,
            loansNeeded: 3
        })
    })

    it('refuses cubes that do not form one connected group: not-connected', () => {
        expect(refusal(dana(), Start, [FX.alba, FX.brena])).toBe('not-connected')
    })

    it('refuses a cube next to one of the player’s own: joins-other-railway', () => {
        const track = trackOf([FX.dravo, 'dana'])
        expect(refusal(dana({ track }), Start, [FX.alba, FX.plainAlbaBrena, FX.brena])).toBe(
            'joins-other-railway'
        )
    })

    it('refuses a railway reaching fewer than two urban hexes: no-new-urban', () => {
        expect(refusal(dana(), Start, [FX.alba, FX.plainAlbaBrena])).toBe('no-new-urban')
    })

    it('runs beside another player’s cubes and through their hexes', () => {
        const track = trackOf([FX.plainAlbaBrena, 'rhys'], [FX.brena, 'rhys'])
        expect(judgeBuild(dana({ track }), Start, [FX.alba, FX.plainAlbaBrena, FX.brena])).toEqual({
            legal: true,
            price: 14,
            loansNeeded: 3
        })
    })
})

describe('starting in an Istanbul Approach (rules-interpretations.md, Starting in an Istanbul Approach)', () => {
    it('places the single cube for nothing, with no second urban hex', () => {
        expect(judgeBuild(dana(), Start, [FX.approachWest])).toEqual({
            legal: true,
            price: 0,
            loansNeeded: 0
        })
    })

    it('may sit next to the player’s own railway', () => {
        const track = trackOf([FX.plainBrenaDravo, 'dana'])
        expect(judgeBuild(dana({ track }), Start, [FX.approachWest]).legal).toBe(true)
    })

    it('refuses an Approach cube placed with any other cube: approach-only-by-start', () => {
        expect(refusal(dana(), Start, [FX.corvo, FX.approachNorth])).toBe('approach-only-by-start')
    })

    it('refuses an Approach cube from an Expand or a Merge: approach-only-by-start', () => {
        const track = trackOf([FX.plainBrenaDravo, 'dana'], [FX.corvo, 'dana'])
        expect(refusal(dana({ track }), Expand, [FX.approachWest])).toBe('approach-only-by-start')
        expect(refusal(dana({ track }), Merge, [FX.approachNorth])).toBe('approach-only-by-start')
    })

    it('refuses a second Approach to a player who holds one: approach-taken', () => {
        const track = trackOf([FX.approachNorth, 'dana'])
        expect(refusal(dana({ track }), Start, [FX.approachWest])).toBe('approach-taken')
    })

    it('takes a second player into an Approach, but not a third', () => {
        const track = trackOf([FX.approachWest, 'rhys'])
        expect(judgeBuild(dana({ track }), Start, [FX.approachWest]).legal).toBe(true)
        const full = trackOf([FX.approachWest, 'rhys'], [FX.approachWest, 'ann'])
        expect(refusal(dana({ track: full }), Start, [FX.approachWest])).toBe('hex-at-capacity')
    })
})

describe('Expand (rules-interpretations.md, Expand)', () => {
    const alba = trackOf([FX.alba, 'dana'])

    it('extends one railway to an urban hex new to it', () => {
        expect(judgeBuild(dana({ track: alba }), Expand, [FX.plainAlbaBrena, FX.brena])).toEqual({
            legal: true,
            price: 7,
            loansNeeded: 2
        })
    })

    it('refuses cubes touching none of the player’s railways: not-connected', () => {
        expect(refusal(dana({ track: alba }), Expand, [FX.corvo])).toBe('not-connected')
        expect(refusal(dana(), Expand, [FX.alba])).toBe('not-connected')
    })

    it('refuses a cube cut off from the railway it extends: not-connected', () => {
        expect(refusal(dana({ track: alba }), Expand, [FX.plainAlbaBrena, FX.corvo])).toBe(
            'not-connected'
        )
    })

    it('refuses cubes touching a second railway of the player: joins-other-railway', () => {
        const track = trackOf([FX.alba, 'dana'], [FX.dravo, 'dana'])
        expect(refusal(dana({ track }), Expand, [FX.plainAlbaBrena, FX.brena])).toBe(
            'joins-other-railway'
        )
    })

    it('refuses an extension reaching no urban hex: no-new-urban', () => {
        expect(refusal(dana({ track: alba }), Expand, [FX.plainAlbaBrena])).toBe('no-new-urban')
    })
})

describe('Merge (rules-interpretations.md, Merge)', () => {
    const twoRailways = trackOf([FX.alba, 'dana'], [FX.dravo, 'dana'])

    it('joins two of the player’s railways, with no urban hex needed', () => {
        expect(judgeBuild(dana({ track: twoRailways }), Merge, [FX.plainAlbaBrena])).toEqual({
            legal: true,
            price: 3,
            loansNeeded: 1
        })
    })

    it('joins three railways at once', () => {
        const track = trackOf([FX.alba, 'dana'], [FX.dravo, 'dana'], [FX.plainSouth, 'dana'])
        expect(judgeBuild(dana({ track }), Merge, [FX.plainAlbaFara]).legal).toBe(true)
    })

    it('refuses cubes joining fewer than two railways: no-join', () => {
        expect(
            refusal(dana({ track: trackOf([FX.alba, 'dana']) }), Merge, [FX.plainAlbaBrena])
        ).toBe('no-join')
        expect(refusal(dana(), Merge, [FX.plainAlbaBrena])).toBe('no-join')
    })

    it('refuses a cube cut off from the merged railway: not-connected', () => {
        expect(refusal(dana({ track: twoRailways }), Merge, [FX.plainAlbaBrena, FX.corvo])).toBe(
            'not-connected'
        )
    })
})

describe('refusals for any build', () => {
    it('refuses an insolvent player: insolvent', () => {
        expect(refusal(dana({ loans: 16 }), Start, [FX.approachWest])).toBe('insolvent')
    })

    it('refuses a build of no cube: no-cubes', () => {
        expect(refusal(dana(), Start, [])).toBe('no-cubes')
    })

    it('refuses more cubes than the supply holds: empty-supply', () => {
        expect(refusal(dana({ supply: 2 }), Start, [FX.alba, FX.plainAlbaBrena, FX.brena])).toBe(
            'empty-supply'
        )
    })

    it('refuses more cubes than the build limit: over-build-limit (rules-interpretations.md, Build limit)', () => {
        const hexIds = [FX.alba, FX.plainAlbaBrena, FX.brena, FX.hillsBrenaCorvo]
        expect(refusal(dana(), Start, hexIds)).toBe('over-build-limit')
        expect(judgeBuild(dana({ buildLimit: 4 }), Start, hexIds).legal).toBe(true)
    })

    it('refuses a hex not on the board: unknown-hex', () => {
        expect(refusal(dana(), Start, [FX.alba, 'hex.9-9'])).toBe('unknown-hex')
    })

    it('refuses a hex holding the player’s cube, or named twice: player-in-hex', () => {
        expect(refusal(dana({ track: trackOf([FX.alba, 'dana']) }), Expand, [FX.alba])).toBe(
            'player-in-hex'
        )
        expect(refusal(dana(), Start, [FX.alba, FX.plainAlbaBrena, FX.alba])).toBe('player-in-hex')
    })

    it('refuses a hex with no room: hex-at-capacity', () => {
        const track = trackOf([FX.alba, 'dana'], [FX.brena, 'rhys'], [FX.brena, 'ann'])
        expect(refusal(dana({ track }), Expand, [FX.plainAlbaBrena, FX.brena])).toBe(
            'hex-at-capacity'
        )
    })

    it('refuses inner Istanbul: closed-hex', () => {
        expect(refusal(dana(), Start, [FX.corvo, FX.approachEast, FX.istanbul])).toBe(
            'approach-only-by-start'
        )
        expect(refusal(dana(), Start, [FX.istanbul])).toBe('closed-hex')
    })

    it('refuses a build whose loans would pass 16: over-loan-limit (rules-interpretations.md, The loan ceiling)', () => {
        const hexIds = [FX.alba, FX.plainAlbaBrena, FX.brena]
        expect(refusal(dana({ loans: 14 }), Start, hexIds)).toBe('over-loan-limit')
        expect(judgeBuild(dana({ loans: 13 }), Start, hexIds)).toEqual({
            legal: true,
            price: 12,
            loansNeeded: 3
        })
        expect(judgeBuild(dana({ loans: 14, cash: 5 }), Start, hexIds).legal).toBe(true)
    })
})

describe('the kind of a staged set', () => {
    it('is a Start touching no railway, an Expand touching one and a Merge touching two', () => {
        const track = trackOf([FX.alba, 'dana'], [FX.dravo, 'dana'])
        expect(classifyBuild(dana({ track }), [FX.corvo])).toBe(Start)
        expect(classifyBuild(dana({ track }), [FX.plainNorthWest])).toBe(Expand)
        expect(classifyBuild(dana({ track }), [FX.plainAlbaBrena])).toBe(Merge)
    })

    it('is a Start for a lone Approach cube beside the player’s railway', () => {
        const track = trackOf([FX.plainBrenaDravo, 'dana'])
        expect(classifyBuild(dana({ track }), [FX.approachWest])).toBe(Start)
    })
})

describe('the legal next hexes of a partly staged build', () => {
    it('offers a Start any hex with room away from the player’s cubes, an Approach included', () => {
        const track = trackOf([FX.fara, 'dana'])
        const hexIds = legalNextHexes(dana({ track }), Start, [])
        expect(hexIds).toContain(FX.alba)
        expect(hexIds).toContain(FX.approachWest)
        expect(hexIds).not.toContain(FX.fara)
        expect(hexIds).not.toContain(FX.plainAlbaFara)
        expect(hexIds).not.toContain(FX.istanbul)
        expect(nextHexRefusal(dana({ track }), Start, [], FX.plainAlbaFara)).toBe(
            'joins-other-railway'
        )
    })

    it('continues a Start only next to its staged cubes, away from the player’s own', () => {
        const track = trackOf([FX.fara, 'dana'])
        expect(legalNextHexes(dana({ track }), Start, [FX.alba])).toEqual([
            FX.plainNorthWest,
            FX.plainAlbaBrena,
            FX.mountain
        ])
    })

    it('continues an Expand from its railway, never into a second railway or an Approach', () => {
        const track = trackOf([FX.alba, 'dana'], [FX.dravo, 'dana'])
        expect(legalNextHexes(dana({ track }), Expand, [])).toEqual([
            FX.plainNorthWest,
            FX.brena,
            FX.mountain,
            FX.plainBrenaDravo,
            FX.fara,
            FX.plainFaraDravo
        ])
        expect(nextHexRefusal(dana({ track }), Expand, [], FX.plainAlbaBrena)).toBe(
            'joins-other-railway'
        )
    })

    it('extends a Merge from any of the player’s railways or its staged cubes', () => {
        const track = trackOf([FX.alba, 'dana'], [FX.corvo, 'dana'])
        expect(
            nextHexRefusal(dana({ track }), Merge, [FX.plainAlbaBrena], FX.brena)
        ).toBeUndefined()
        expect(nextHexRefusal(dana({ track }), Merge, [FX.plainAlbaBrena], FX.elm)).toBe(
            'not-connected'
        )
    })

    it('offers nothing once the build limit is reached, or after a lone Approach cube', () => {
        expect(legalNextHexes(dana(), Start, [FX.alba, FX.plainAlbaBrena, FX.brena])).toEqual([])
        expect(legalNextHexes(dana(), Start, [FX.approachWest])).toEqual([])
    })

    it('offers nothing to an insolvent player', () => {
        expect(legalNextHexes(dana({ loans: 16 }), Start, [])).toEqual([])
    })
})

describe('a build situation from the game state', () => {
    it('reads the board, track, build limit and the player’s supply, cash and loans', () => {
        const state = stateWith({ buildLimit: 5 })
        const situation = buildSituation(state, 'rhys')
        expect(situation).toMatchObject({
            track: [],
            buildLimit: 5,
            playerId: 'rhys',
            supply: 29,
            cash: 0,
            loans: 0
        })
    })
})
