import {
    GameAction,
    HydratableAction,
    MachineContext,
    assert,
    assertExists
} from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { CityId } from '../data/ids.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'
import { treasuryOf } from '../rules/build.js'
import { homeOptions } from '../rules/charter.js'
import { ActionTurn, turnNumber } from '../rules/turns.js'

export type ChooseHomeRefusal = 'no-home-to-choose' | 'not-the-president' | 'not-a-home-option'

export type ChooseHomeVerdict = { legal: true } | { legal: false; reason: ChooseHomeRefusal }

export type ChooseHomeMetadata = Type.Static<typeof ChooseHomeMetadata>
export const ChooseHomeMetadata = Type.Object({
    turn: ActionTurn
})

export type ChooseHome = Type.Static<typeof ChooseHome>
export const ChooseHome = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.ChooseHome),
            playerId: Type.String(),
            metadata: Type.Optional(ChooseHomeMetadata),
            cityId: CityId
        })
    ])
)

export const ChooseHomeValidator = Compile(ChooseHome)

export function isChooseHome(action?: GameAction): action is ChooseHome {
    return action?.type === ActionType.ChooseHome
}

// The President's choice between two start cities; the game's own when there is one.
export class HydratedChooseHome extends HydratableAction<typeof ChooseHome> implements ChooseHome {
    declare type: ActionType.ChooseHome
    declare playerId: string
    declare metadata?: ChooseHomeMetadata
    declare cityId: CityId

    constructor(data: ChooseHome) {
        super(data, ChooseHomeValidator)
    }

    // Charter a Railroad: a railroad that is not one of the starting set starts in one of its start
    // cities, one from which it can build to a second city (rules-interpretations: Home city).
    verdict(state: HydratedGulfMobileOhioGameState): ChooseHomeVerdict {
        const building = state.building
        const railroad = building ? state.railroads[building.railroadId] : undefined
        if (
            building?.kind !== 'charter' ||
            building.cubesPlaced > 0 ||
            railroad?.status !== 'chartered' ||
            railroad.homeCityId !== undefined ||
            state.board.railroad(building.railroadId).starting
        ) {
            return { legal: false, reason: 'no-home-to-choose' }
        }
        if (building.playerId !== this.playerId) {
            return { legal: false, reason: 'not-the-president' }
        }
        const options = homeOptions(state.board, state, building.railroadId, treasuryOf(building))
        if (!options.includes(this.cityId)) {
            return { legal: false, reason: 'not-a-home-option' }
        }
        return { legal: true }
    }

    apply(state: HydratedGulfMobileOhioGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`${this.playerId} cannot start in ${this.cityId}: ${verdict.reason}`)
        }
        const building = state.building
        assertExists(building, 'No charter is in progress')
        const railroad = state.railroads[building.railroadId]
        assert(railroad?.status === 'chartered', `${building.railroadId} is not chartered`)
        state.railroads[building.railroadId] = { ...railroad, homeCityId: this.cityId }
        this.metadata = { turn: turnNumber(state) }
    }
}
