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

// Provisional: read from the rulebook's small picture of the cards, to be confirmed from a card of
// each district.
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
        districtId
    }))
)

const CLAIMS_BY_ID: ReadonlyMap<string, Claim> = new Map(CLAIMS.map((claim) => [claim.id, claim]))

export function claimDistrict(claimId: ClaimId): DistrictId {
    const claim = CLAIMS_BY_ID.get(claimId)
    assertExists(claim, `No claim ${claimId}`)
    return claim.districtId
}

export function claimVp(claimId: ClaimId): number {
    return DISTRICT_VP[claimDistrict(claimId)]
}
