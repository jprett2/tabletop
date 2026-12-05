import { assertExists } from '@tabletop/common'
import * as Type from 'typebox'
import { DISTRICT_IDS, DistrictId } from './coloradoMap.js'

// `claim.<district>.<n>`, n counting from 1 within the district.
export const ClaimId = Type.TemplateLiteral(
    [Type.Literal('claim.'), DistrictId, Type.Literal('.'), Type.Number()],
    { default: 'claim.leadville.1' }
)
export type ClaimId = Type.Static<typeof ClaimId>

export type Claim = {
    readonly id: ClaimId
    readonly districtId: DistrictId
    // The name printed on the card.
    readonly name: string
}

export const CLAIMS_PER_DISTRICT: Readonly<Record<DistrictId, number>> = {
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
}

// The names printed on each district's cards, in card order: claim n of a district is the n-th name.
export const CLAIM_NAMES: Readonly<Record<DistrictId, readonly string[]>> = {
    leadville: [
        'Square Dime',
        'Brass Monkey',
        'Crown Seven',
        'Dutch Girl',
        'Wooden Nickel',
        'Hoodo Gulch',
        'Admiral Foote',
        'Smokey Hole',
        'Jack Pot',
        'Gold Bullet',
        'Liberty Bell'
    ],
    silverton: [
        'Cyanide Wash',
        'Yankee Girl',
        'Sweet Sue',
        'Union Rebel',
        'Fat Pirate',
        'Gone West',
        'Blind Drunk',
        'Victory Creek',
        'New Cardiff',
        'Plain Jane'
    ],
    creede: [
        'Tough Nut',
        'Rusty Bucket',
        'Corporal Bill',
        'Wind Up',
        'Bean Pot',
        "Betty's Promise",
        'Tricky Dave',
        'Blue Ridge',
        'Home Brew'
    ],
    'crested-butte': [
        'Broken Trail',
        "Jobu's Gift",
        'Old Reliable',
        'Third Joker',
        'Never Faithful',
        'Bent Ace',
        'Lone Star',
        'Ready Pay'
    ],
    aspen: [
        'Pay Master',
        'Bottom Dollar',
        'No Guarantee',
        'Rough Rider',
        'Monkey Wrench',
        'Tell No Lie',
        'Turkey Shoot'
    ],
    'cripple-creek': [
        'Lying Brit',
        'Slick Dick',
        "Hud's Hope",
        'Dim Derk',
        'Bad Pete',
        'Jolly Gents'
    ],
    ouray: ['Wu Master', 'Whiskey Keg', 'Tiny Tim', 'Hard Luck', 'Bonanza City'],
    georgetown: ['Broken Toe', 'Last Chance', 'Eagle Claw', 'Dead Prince'],
    telluride: ['Gay Blade', 'Bent Nose', 'Sure Thing'],
    'lake-city': ['Good Hootch', 'Lucky You']
}

// Every claim of a district prints the same victory points.
export const DISTRICT_VP: Readonly<Record<DistrictId, number>> = {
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
}

export const CLAIMS: readonly Claim[] = DISTRICT_IDS.flatMap((districtId) =>
    Array.from({ length: CLAIMS_PER_DISTRICT[districtId] }, (_, index): Claim => ({
        id: `claim.${districtId}.${index + 1}`,
        districtId,
        name: claimName(districtId, index + 1)
    }))
)

// The printed name of a district's n-th card, n counting from 1.
export function claimName(districtId: DistrictId, claimNumber: number): string {
    const name = CLAIM_NAMES[districtId][claimNumber - 1]
    assertExists(name, `No claim ${claimNumber} of ${districtId}`)
    return name
}

// The name of the card a mine on the Mine Track is.
export function mineClaimName(mine: { districtId: DistrictId; claimNumber: number }): string {
    return claimName(mine.districtId, mine.claimNumber)
}

const CLAIMS_BY_ID: ReadonlyMap<string, Claim> = new Map(CLAIMS.map((claim) => [claim.id, claim]))

export function claimDistrict(claimId: ClaimId): DistrictId {
    const claim = CLAIMS_BY_ID.get(claimId)
    assertExists(claim, `No claim ${claimId}`)
    return claim.districtId
}

// Claims of one district are interchangeable, so a pile of claims (a Holding, the set-aside five,
// the discards) is a count per district; a district with none is absent or 0.
export const ClaimCounts = Type.Partial(Type.Record(DistrictId, Type.Integer({ minimum: 0 })))
export type ClaimCounts = Type.Static<typeof ClaimCounts>

export function claimCount(counts: ClaimCounts, districtId: DistrictId): number {
    return counts[districtId] ?? 0
}

export function totalClaims(counts: ClaimCounts): number {
    return DISTRICT_IDS.reduce((total, districtId) => total + claimCount(counts, districtId), 0)
}

// The districts the pile holds at least one claim of, in district order.
export function districtsHeld(counts: ClaimCounts): DistrictId[] {
    return DISTRICT_IDS.filter((districtId) => claimCount(counts, districtId) > 0)
}

// The pile with `change` claims of the district added (or taken, when negative); a district left
// with none is dropped.
export function withClaims(
    counts: ClaimCounts,
    districtId: DistrictId,
    change: number
): ClaimCounts {
    const count = claimCount(counts, districtId) + change
    if (count < 0) {
        throw new Error(`No ${districtId} claim to take`)
    }
    const next: ClaimCounts = { ...counts }
    if (count > 0) {
        next[districtId] = count
    } else {
        delete next[districtId]
    }
    return next
}

export function countByDistrict(claimIds: readonly ClaimId[]): ClaimCounts {
    return claimIds.reduce(
        (counts: ClaimCounts, claimId) => withClaims(counts, claimDistrict(claimId), 1),
        {}
    )
}
