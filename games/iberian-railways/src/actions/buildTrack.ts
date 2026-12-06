import { GameAction, HydratableAction, assert, type MachineContext } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { ActionSpaceSchema, isBuildAction } from '../data/actionSpaces.js'
import { IBERIAN_MAP } from '../data/iberianMap.js'
import { CardId } from '../data/cards.js'
import { HexId } from '../data/hexes.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedIberianRailwaysGameState } from '../model/gameState.js'
import { buildSituation, judgeBuild } from '../rules/build.js'
import { cardsVoided } from '../rules/businessInterests.js'
import { BuildIncome, buildIncome, incomeGained } from '../rules/income.js'
import { RoundNumber } from './round.js'

export type BuildTrackMetadata = Type.Static<typeof BuildTrackMetadata>
export const BuildTrackMetadata = Type.Object({
    round: RoundNumber,
    action: ActionSpaceSchema,
    price: Type.Integer({ minimum: 0 }),
    loansTaken: Type.Integer({ minimum: 0 }),
    // By source, before the income cap.
    income: BuildIncome,
    // What income rose by, after the cap.
    incomeGained: Type.Integer({ minimum: 0 }),
    incomeMarkersTaken: Type.Integer({ minimum: 0 }),
    // Other holders' cards turned face down because their hex filled without them.
    cardsVoided: Type.Array(CardId)
})

export type BuildTrack = Type.Static<typeof BuildTrack>
export const BuildTrack = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.BuildTrack),
            playerId: Type.String(),
            metadata: Type.Optional(BuildTrackMetadata),
            // In the order the cubes are placed.
            hexes: Type.Array(HexId)
        })
    ])
)

export const BuildTrackValidator = Compile(BuildTrack)

export function isBuildTrack(action?: GameAction): action is BuildTrack {
    return action?.type === ActionType.BuildTrack
}

// The whole staged set is committed at once and judged as a set for the chosen action
// (rules-interpretations.md, Building a set).
export class HydratedBuildTrack extends HydratableAction<typeof BuildTrack> implements BuildTrack {
    declare type: ActionType.BuildTrack
    declare playerId: string
    declare metadata?: BuildTrackMetadata
    declare hexes: HexId[]

    constructor(data: BuildTrack) {
        super(data, BuildTrackValidator)
    }

    apply(state: HydratedIberianRailwaysGameState, _context?: MachineContext) {
        const action = state.getPlayerState(this.playerId).lastAction
        assert(isBuildAction(action), `${this.playerId} chose ${action}, which builds no track`)
        const verdict = judgeBuild(buildSituation(state, this.playerId), action, this.hexes)
        if (!verdict.legal) {
            throw new Error(`${this.playerId} may not build there: ${verdict.reason}`)
        }
        const income = buildIncome(
            IBERIAN_MAP,
            state.track,
            state.cards,
            this.playerId,
            action,
            this.hexes
        )
        const loansTaken = state.pay(this.playerId, verdict.price)
        state.placeCubes(this.playerId, this.hexes)
        const voided = cardsVoided(IBERIAN_MAP, state.track, state.cards).map((card) => card.id)
        state.turnCardsFaceDown([...income.cards.map((card) => card.cardId), ...voided])
        const raise = state.raiseIncome(this.playerId, incomeGained(income))
        state.builtThisTurn = verdict.cubesBuilt > 0
        this.metadata = {
            round: state.currentRoundNumber(),
            action,
            price: verdict.price,
            loansTaken,
            income,
            incomeGained: raise.gained,
            incomeMarkersTaken: raise.markersTaken,
            cardsVoided: voided
        }
    }

    // An insolvent player, or one with an empty supply, can only build nothing.
    static canBuild(state: HydratedIberianRailwaysGameState, playerId: string): boolean {
        return !state.getPlayerState(playerId).isInsolvent && state.supplyOf(playerId) > 0
    }
}
