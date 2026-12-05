import { GameAction, HydratableAction, MachineContext, assertExists } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { RailroadColour } from '../data/colours.js'
import { CityId } from '../data/ids.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedGulfMobileOhioGameState } from '../model/gameState.js'
import { treasuryOf } from '../rules/build.js'
import { derivedHome, leadingColours } from '../rules/charter.js'
import { ActionTurn, turnNumber } from '../rules/turns.js'

export type ChooseColourRefusal =
    'no-colour-to-choose' | 'not-the-president' | 'not-a-leading-colour'

export type ChooseColourVerdict = { legal: true } | { legal: false; reason: ChooseColourRefusal }

export type ChooseColourMetadata = Type.Static<typeof ChooseColourMetadata>
export const ChooseColourMetadata = Type.Object({
    turn: ActionTurn,
    // A starting railroad's printed home city, when it builds from there at once; a home chosen or
    // set later is named by its own action.
    homeCityId: Type.Optional(CityId)
})

export type ChooseColour = Type.Static<typeof ChooseColour>
export const ChooseColour = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.ChooseColour),
            playerId: Type.String(),
            metadata: Type.Optional(ChooseColourMetadata),
            colour: RailroadColour
        })
    ])
)

export const ChooseColourValidator = Compile(ChooseColour)

export function isChooseColour(action?: GameAction): action is ChooseColour {
    return action?.type === ActionType.ChooseColour
}

// The President's choice among tied colours; the game's own when one colour leads.
export class HydratedChooseColour
    extends HydratableAction<typeof ChooseColour>
    implements ChooseColour
{
    declare type: ActionType.ChooseColour
    declare playerId: string
    declare metadata?: ChooseColourMetadata
    declare colour: RailroadColour

    constructor(data: ChooseColour) {
        super(data, ChooseColourValidator)
    }

    // Charter a Railroad: the new President takes a colour with the most cubes left
    // (rules-interpretations: Colour and its cube).
    verdict(state: HydratedGulfMobileOhioGameState): ChooseColourVerdict {
        const building = state.building
        if (
            building?.kind !== 'charter' ||
            state.railroads[building.railroadId]?.status !== 'available'
        ) {
            return { legal: false, reason: 'no-colour-to-choose' }
        }
        if (building.playerId !== this.playerId) {
            return { legal: false, reason: 'not-the-president' }
        }
        if (!leadingColours(state).includes(this.colour)) {
            return { legal: false, reason: 'not-a-leading-colour' }
        }
        return { legal: true }
    }

    // The railroad keeps the colour all game, and the cube put on its Charter share counts against
    // the colour's supply from now on (rules-interpretations: Supply counts the Charter cube). The
    // record names a starting railroad's printed home when it builds from there at once.
    apply(state: HydratedGulfMobileOhioGameState, _context?: MachineContext) {
        const verdict = this.verdict(state)
        if (!verdict.legal) {
            throw new Error(`${this.playerId} cannot choose ${this.colour}: ${verdict.reason}`)
        }
        const building = state.building
        assertExists(building, 'No charter is in progress')
        const { railroadId } = building
        state.railroads[railroadId] = { status: 'chartered', colour: this.colour }
        const homeCityId = derivedHome(state.board, state, railroadId, treasuryOf(building))
        this.metadata = {
            turn: turnNumber(state),
            ...(homeCityId === undefined ? {} : { homeCityId })
        }
    }
}
