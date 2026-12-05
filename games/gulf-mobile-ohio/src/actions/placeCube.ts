import { GameAction, HydratableAction, MachineContext, assertExists } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { CUBE_COST } from '../data/building.js'
import { RailroadColour } from '../data/colours.js'
import { HexId } from '../data/hexes.js'
import { RailroadId } from '../data/ids.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'
import { makeAvailable, railroadsMadeAvailable } from '../rules/availability.js'
import { buildLimits, treasuryOf } from '../rules/build.js'
import { placementTest, type PlacementRefusal } from '../rules/placement.js'
import { trackWith } from '../rules/track.js'
import { ActionTurn, turnNumber } from '../rules/turns.js'
import { cubeVp, cubeVpTotal } from '../rules/victoryPoints.js'

export type PlaceCubeRefusal = 'not-building' | 'not-the-builder' | 'off-map' | PlacementRefusal

export type PlaceCubeVerdict = { legal: true } | { legal: false; reason: PlaceCubeRefusal }

// What one cube scored its placer, part by part.
export type CubeVpRecord = Type.Static<typeof CubeVpRecord>
export const CubeVpRecord = Type.Object({
    city: Type.Integer({ minimum: 0 }),
    colours: Type.Array(RailroadColour),
    charterBonus: Type.Integer({ minimum: 0 })
})

export type PlaceCubeMetadata = Type.Static<typeof PlaceCubeMetadata>
export const PlaceCubeMetadata = Type.Object({
    turn: ActionTurn,
    railroadId: RailroadId,
    cost: Type.Integer({ minimum: 0 }),
    // Who paid the cost: the build's treasury, or the President's own cash.
    paidFrom: Type.Enum(['treasury', 'cash']),
    vp: CubeVpRecord,
    // The railroads the cube made available, in the map's order.
    madeAvailable: Type.Array(RailroadId)
})

export type PlaceCube = Type.Static<typeof PlaceCube>
export const PlaceCube = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.PlaceCube),
            playerId: Type.String(),
            metadata: Type.Optional(PlaceCubeMetadata),
            hexId: HexId
        })
    ])
)

export const PlaceCubeValidator = Compile(PlaceCube)

export function isPlaceCube(action?: GameAction): action is PlaceCube {
    return action?.type === ActionType.PlaceCube
}

export class HydratedPlaceCube extends HydratableAction<typeof PlaceCube> implements PlaceCube {
    declare type: ActionType.PlaceCube
    declare playerId: string
    declare metadata?: PlaceCubeMetadata
    declare hexId: HexId

    constructor(data: PlaceCube) {
        super(data, PlaceCubeValidator)
    }

    // Building: one cube of the railroad being built, by the player building it, judged by the
    // placement clauses on the board as it stands (rules-interpretations: One cube per action).
    verdict(state: HydratedGulfMobileOhioGameState): PlaceCubeVerdict {
        const building = state.building
        if (building === undefined) {
            return { legal: false, reason: 'not-building' }
        }
        if (building.playerId !== this.playerId) {
            return { legal: false, reason: 'not-the-builder' }
        }
        if (!state.board.hasHex(this.hexId)) {
            return { legal: false, reason: 'off-map' }
        }
        return placementTest(
            state.board,
            state,
            building.railroadId,
            this.hexId,
            buildLimits(state, building)
        )
    }

    // Building: the cube costs $3, from the treasury or the President's cash, and scores its
    // placer at once; a cube in a start city makes that city's railroads available
    // (rules-interpretations: Who pays for a cube, Availability at once).
    apply(state: HydratedGulfMobileOhioGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`No cube can go in ${this.hexId}: ${verdict.reason}`)
        }
        const building = state.building
        assertExists(building, 'No build is in progress')
        const { railroadId } = building
        const vp = cubeVp(state.board, state, railroadId, this.hexId, {
            charter: building.kind === 'charter'
        })
        const paidFrom = building.kind === 'presidential' ? 'cash' : 'treasury'
        if (paidFrom === 'cash') {
            state.getPlayerState(building.playerId).cash -= CUBE_COST
        } else {
            building.treasury = treasuryOf(building) - CUBE_COST
        }
        building.cubesPlaced += 1
        state.track = trackWith(state.track, { hexId: this.hexId, railroadId })
        const madeAvailable = railroadsMadeAvailable(state.board, state.railroads, this.hexId)
        state.railroads = makeAvailable(state.railroads, madeAvailable)
        state.getPlayerState(this.playerId).vp += cubeVpTotal(vp)
        this.metadata = {
            turn: turnNumber(state),
            railroadId,
            cost: CUBE_COST,
            paidFrom,
            vp,
            madeAvailable
        }
    }
}
