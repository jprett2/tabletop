import { GameAction, HydratableAction, MachineContext } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { CityId, coloradoBoard } from '../data/coloradoMap.js'
import { HexId } from '../data/hexes.js'
import { RailroadId } from '../data/railroads.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedColoradoMidlandGameState } from '../model/gameState.js'
import { hasRoomIn } from '../rules/placement.js'
import { ActionRound, roundNumber } from '../rules/round.js'
import { unusedColourGroups } from '../rules/supply.js'
import { trackWith } from '../rules/track.js'
import { firstPlayerId, turnPlayerId } from '../rules/turnOrder.js'

export type StartRailroadRefusal = 'not-first-player' | 'group-not-unused' | 'city-full'

export type StartRailroadVerdict = { legal: true } | { legal: false; reason: StartRailroadRefusal }

export type StartRailroadMetadata = Type.Static<typeof StartRailroadMetadata>
export const StartRailroadMetadata = Type.Object({
    round: ActionRound,
    hexId: HexId
})

export type StartRailroad = Type.Static<typeof StartRailroad>
export const StartRailroad = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.StartRailroad),
            playerId: Type.String(),
            metadata: Type.Optional(StartRailroadMetadata),
            groupId: RailroadId,
            cityId: CityId
        })
    ])
)

export const StartRailroadValidator = Compile(StartRailroad)

export function isStartRailroad(action?: GameAction): action is StartRailroad {
    return action?.type === ActionType.StartRailroad
}

export class HydratedStartRailroad
    extends HydratableAction<typeof StartRailroad>
    implements StartRailroad
{
    declare type: ActionType.StartRailroad
    declare playerId: string
    declare metadata?: StartRailroadMetadata
    declare groupId: RailroadId
    declare cityId: CityId

    constructor(data: StartRailroad) {
        super(data, StartRailroadValidator)
    }

    // Start a Railroad: the First Player only, on their turn, with an unused colour group, in one of
    // the four cities with room (rules-interpretations: Start a railroad).
    verdict(state: HydratedColoradoMidlandGameState): StartRailroadVerdict {
        if (this.playerId !== turnPlayerId(state) || this.playerId !== firstPlayerId(state)) {
            return { legal: false, reason: 'not-first-player' }
        }
        if (!unusedColourGroups(state.railroads).includes(this.groupId)) {
            return { legal: false, reason: 'group-not-unused' }
        }
        const board = coloradoBoard()
        if (!hasRoomIn(board, state.track, board.cityHexId(this.cityId))) {
            return { legal: false, reason: 'city-full' }
        }
        return { legal: true }
    }

    // Start a Railroad: one cube of the group goes in the city, at no cost; it is the whole action.
    apply(state: HydratedColoradoMidlandGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`${this.groupId} cannot start in ${this.cityId}: ${verdict.reason}`)
        }
        const hexId = coloradoBoard().cityHexId(this.cityId)
        state.railroads = [...state.railroads, { id: this.groupId, groups: [this.groupId] }]
        state.track = trackWith(state.track, { hexId, railroadId: this.groupId })
        this.metadata = { round: roundNumber(state), hexId }
    }
}
