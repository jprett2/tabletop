import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext, assert } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { RailroadId } from '../maps/types.js'
import type { HydratedSpGameState } from '../model/gameState.js'
import { IncomeChange, incomeChanges } from '../model/income.js'

export type BuildTrackMetadata = Type.Static<typeof BuildTrackMetadata>
export const BuildTrackMetadata = Type.Object({
    cost: Type.Number(),
    incomes: Type.Array(IncomeChange),
    round: Type.Number()
})

export type BuildTrack = Type.Static<typeof BuildTrack>
export const BuildTrack = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.BuildTrack),
            playerId: Type.String(),
            metadata: Type.Optional(BuildTrackMetadata),
            railroadId: Type.Enum(RailroadId),
            linkId: Type.String()
        })
    ])
)

export const BuildTrackValidator = Compile(BuildTrack)

export function isBuildTrack(action?: GameAction): action is BuildTrack {
    return action?.type === ActionType.BuildTrack
}

export class HydratedBuildTrack extends HydratableAction<typeof BuildTrack> implements BuildTrack {
    declare type: ActionType.BuildTrack
    declare playerId: string
    declare metadata?: BuildTrackMetadata
    declare railroadId: RailroadId
    declare linkId: string

    constructor(data: BuildTrack) {
        super(data, BuildTrackValidator)
    }

    apply(state: HydratedSpGameState, _context?: MachineContext) {
        this.validateFreeBuild(state)
        const before = state.incomes()
        state.links.push({ linkId: this.linkId, railroadId: this.railroadId })
        this.metadata = {
            cost: 0,
            incomes: incomeChanges(before, state.incomes()),
            round: state.roundNumber()
        }
    }

    // The free first link, right after the railroad's initial auction: it costs nothing.
    private validateFreeBuild(state: HydratedSpGameState) {
        assert(state.machineState === MachineState.FreeBuild, 'No free link is due')
        assert(
            this.railroadId === state.latestInitialAuctionRailroadId(),
            'The free link belongs to another railroad'
        )
        assert(
            this.playerId === state.presidentId(this.railroadId),
            'Only the railroad’s President builds its free link'
        )
        assert(
            state.homeLinks(this.railroadId).includes(this.linkId),
            'The free link must leave the railroad’s home city'
        )
    }

    static canBuildFree(state: HydratedSpGameState, playerId: string): boolean {
        return state.presidentId(state.latestInitialAuctionRailroadId()) === playerId
    }
}
