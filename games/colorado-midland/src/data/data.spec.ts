import { describe, expect, it } from 'vitest'
import { ColoradoMidlandColors } from '../definition/colors.js'
import {
    CLAIMS,
    CLAIMS_PER_DISTRICT,
    DISTRICT_VP,
    claimCount,
    claimDistrict,
    claimName,
    countByDistrict,
    districtsHeld,
    totalClaims,
    withClaims,
    type ClaimId
} from './claims.js'
import { CITIES, CITY_IDS, DISTRICTS, DISTRICT_IDS } from './coloradoMap.js'
import { END_VP_THRESHOLD } from './endConditions.js'
import {
    CLAIMS_DEALT,
    CLAIMS_SET_ASIDE,
    MINE_TRACK_LENGTH,
    PLAYER_COUNTS,
    closuresPerRound
} from './playerCounts.js'
import {
    CUBES_PER_COLOUR_GROUP,
    MAX_COLOUR_GROUPS_PER_RAILROAD,
    RAILROADS,
    RAILROAD_IDS
} from './railroads.js'
import { BUILD_POINTS, TERRAIN, TERRAIN_KINDS } from './terrain.js'

describe('railroads (components: six colour groups of 32 cubes)', () => {
    it('are the six colour groups purple, blue, yellow, green, red and brown', () => {
        expect(RAILROAD_IDS).toEqual([
            'railroad.purple',
            'railroad.blue',
            'railroad.yellow',
            'railroad.green',
            'railroad.red',
            'railroad.brown'
        ])
        expect(RAILROADS.map((railroad) => railroad.id)).toEqual(RAILROAD_IDS)
        expect(RAILROADS.map((railroad) => railroad.color)).toEqual([
            'purple',
            'blue',
            'yellow',
            'green',
            'red',
            'brown'
        ])
    })

    it('have 32 cubes in each colour group, and a railroad holds 3 groups at most (large railroads)', () => {
        expect(CUBES_PER_COLOUR_GROUP).toBe(32)
        expect(MAX_COLOUR_GROUPS_PER_RAILROAD).toBe(3)
    })
})

describe('player colours', () => {
    it('seat five players, none in a railroad colour, so a seat never reads as a railroad', () => {
        expect(ColoradoMidlandColors).toHaveLength(5)
        expect(new Set(ColoradoMidlandColors).size).toBe(5)
        const railroadColors = RAILROADS.map((railroad) => railroad.color)
        for (const color of ColoradoMidlandColors) {
            expect(railroadColors).not.toContain(color)
        }
    })
})

describe('places (the board: four cities and ten mine districts)', () => {
    it('names the four cities a railroad can start in', () => {
        expect(CITY_IDS).toEqual(['denver', 'colorado-springs', 'pueblo', 'trinidad'])
        expect(CITIES.map((city) => city.id)).toEqual(CITY_IDS)
        expect(CITIES.map((city) => city.name)).toEqual([
            'Denver',
            'Colorado Springs',
            'Pueblo',
            'Trinidad'
        ])
    })

    it('names the ten mine districts', () => {
        expect([...DISTRICT_IDS].sort()).toEqual([
            'aspen',
            'creede',
            'crested-butte',
            'cripple-creek',
            'georgetown',
            'lake-city',
            'leadville',
            'ouray',
            'silverton',
            'telluride'
        ])
        expect(DISTRICTS.map((district) => district.id)).toEqual(DISTRICT_IDS)
        expect(DISTRICTS.find((district) => district.id === 'crested-butte')?.name).toBe(
            'Crested Butte'
        )
    })
})

describe('mine claims (components: 65 claims in ten districts)', () => {
    it('are 65, with stable unique ids', () => {
        expect(CLAIMS).toHaveLength(65)
        expect(new Set(CLAIMS.map((claim) => claim.id)).size).toBe(65)
        expect(CLAIMS[0]).toEqual({
            id: 'claim.leadville.1',
            districtId: 'leadville',
            name: 'Square Dime'
        })
    })

    it('count 11/10/9/8/7/6/5/4/3/2 by district', () => {
        const counted = (districtId: string) =>
            CLAIMS.filter((claim) => claim.districtId === districtId).length
        expect(
            Object.fromEntries(DISTRICT_IDS.map((districtId) => [districtId, counted(districtId)]))
        ).toEqual({
            leadville: 11,
            silverton: 10,
            creede: 9,
            'crested-butte': 8,
            aspen: 7,
            'cripple-creek': 6,
            ouray: 5,
            georgetown: 4,
            telluride: 3,
            'lake-city': 2
        })
        expect(CLAIMS_PER_DISTRICT.leadville).toBe(11)
    })

    it('print 1 to 5 VP, the same for every claim of a district', () => {
        expect(DISTRICT_VP).toEqual({
            'cripple-creek': 1,
            georgetown: 1,
            leadville: 2,
            'crested-butte': 3,
            aspen: 3,
            'lake-city': 3,
            telluride: 4,
            ouray: 4,
            creede: 4,
            silverton: 5
        })
        const silverton: ClaimId = 'claim.silverton.10'
        expect(claimDistrict(silverton)).toBe('silverton')
        expect(DISTRICT_VP[claimDistrict(silverton)]).toBe(5)
        expect(DISTRICT_VP[claimDistrict('claim.georgetown.1')]).toBe(1)
    })

    it('name each claim with its card’s printed name, claim n of a district taking the n-th name', () => {
        expect(CLAIMS.find((claim) => claim.id === 'claim.georgetown.1')?.name).toBe('Broken Toe')
        expect(CLAIMS.find((claim) => claim.id === 'claim.georgetown.4')?.name).toBe('Dead Prince')
        expect(claimName('lake-city', 2)).toBe('Lucky You')
        expect(claimName('leadville', 11)).toBe('Liberty Bell')
        expect(claimName('silverton', 1)).toBe('Cyanide Wash')
        for (const districtId of DISTRICT_IDS) {
            const names = CLAIMS.filter((claim) => claim.districtId === districtId).map(
                (claim) => claim.name
            )
            expect(names).toHaveLength(CLAIMS_PER_DISTRICT[districtId])
            expect(new Set(names).size).toBe(names.length)
        }
        expect(new Set(CLAIMS.map((claim) => claim.name)).size).toBe(65)
    })

    it('refuses a claim number past the district’s cards', () => {
        expect(() => claimName('lake-city', 3)).toThrow(/lake-city/)
        expect(() => claimName('georgetown', 0)).toThrow(/georgetown/)
    })

    it('refuses an id no claim has', () => {
        expect(() => claimDistrict('claim.lake-city.3')).toThrow(/claim\.lake-city\.3/)
    })
})

describe('a pile of claims (claims of one district are alike, so piles are counts)', () => {
    it('counts claims by district, a district with none absent', () => {
        const pile = countByDistrict(['claim.aspen.2', 'claim.leadville.1', 'claim.aspen.7'])
        expect(pile).toEqual({ aspen: 2, leadville: 1 })
        expect(claimCount(pile, 'aspen')).toBe(2)
        expect(claimCount(pile, 'silverton')).toBe(0)
        expect(claimCount({ silverton: 0 }, 'silverton')).toBe(0)
        expect(totalClaims(pile)).toBe(3)
    })

    it('lists the districts held, in district order', () => {
        expect(districtsHeld({ aspen: 2, leadville: 1, silverton: 0 })).toEqual([
            'leadville',
            'aspen'
        ])
        expect(districtsHeld({})).toEqual([])
    })

    it('adds and takes claims, dropping a district left with none, and refuses one not held', () => {
        expect(withClaims({ aspen: 1 }, 'leadville', 2)).toEqual({ aspen: 1, leadville: 2 })
        expect(withClaims({ aspen: 1, leadville: 2 }, 'aspen', -1)).toEqual({ leadville: 2 })
        expect(() => withClaims({ aspen: 1 }, 'silverton', -1)).toThrow(/silverton/)
    })
})

describe('setup tables by player count (setup: the deal and the Mine Track)', () => {
    it('cover 3, 4 and 5 players', () => {
        expect(PLAYER_COUNTS).toEqual([3, 4, 5])
    })

    it('deal 20, 15 or 12 claims each and set the 5 left over aside, all 65 used', () => {
        expect(CLAIMS_DEALT).toEqual({ 3: 20, 4: 15, 5: 12 })
        expect(CLAIMS_SET_ASIDE).toBe(5)
        for (const playerCount of PLAYER_COUNTS) {
            expect(playerCount * CLAIMS_DEALT[playerCount] + CLAIMS_SET_ASIDE).toBe(CLAIMS.length)
        }
    })

    it('size the Mine Track 9, 12 or 15: three mines for each player', () => {
        expect(MINE_TRACK_LENGTH).toEqual({ 3: 9, 4: 12, 5: 15 })
        for (const playerCount of PLAYER_COUNTS) {
            expect(MINE_TRACK_LENGTH[playerCount]).toBe(3 * playerCount)
        }
    })

    it('close as many mines each round as there are players (close mines)', () => {
        for (const playerCount of PLAYER_COUNTS) {
            expect(closuresPerRound(playerCount)).toBe(playerCount)
        }
    })
})

describe('terrain (the board: hex kinds, build cost and railroads per hex)', () => {
    it('is normal, difficult, mountain pass, city or mine district', () => {
        expect(TERRAIN_KINDS).toEqual(['normal', 'difficult', 'pass', 'city', 'district'])
    })

    it('costs 1, 2, 4, 1 and 1 build points', () => {
        expect(TERRAIN_KINDS.map((kind) => TERRAIN[kind].cost)).toEqual([1, 2, 4, 1, 1])
    })

    it('holds 2, 2, 1, 3 and 3 railroads', () => {
        expect(TERRAIN_KINDS.map((kind) => TERRAIN[kind].capacity)).toEqual([2, 2, 1, 3, 3])
    })

    it('gives a Build 5 points to spend', () => {
        expect(BUILD_POINTS).toBe(5)
    })
})

describe('end of game threshold', () => {
    it('is 60 victory points (rules-interpretations: Sixty VP)', () => {
        expect(END_VP_THRESHOLD).toBe(60)
    })
})
