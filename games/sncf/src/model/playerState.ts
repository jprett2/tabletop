import { assertExists, Color, Hydratable, PlayerState, Visibility } from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { RailroadId } from '../data/railroads.js'
import { MachineState } from '../definition/states.js'

// Sell and Buy Stock: the shares a seat holds, by railroad; a railroad it holds none of is absent.
export type Shares = Type.Static<typeof Shares>
export const Shares = Type.Options(
    Type.Partial(Type.Record(RailroadId, Type.Integer({ minimum: 1 }))),
    {
        additionalProperties: false
    }
)

// Components (player hides): only the seat itself sees its holdings, until the end of the game
// reveals every seat's (rules-interpretations: What is hidden).
const sharesPolicy = Visibility.Policy.anyOf(
    Visibility.Policy.Owner,
    Visibility.Policy.stateEquals('machineState', MachineState.EndOfGame)
)

export type SncfPlayerState = Type.Static<typeof SncfPlayerState>
export const SncfPlayerState = Type.Object({
    ...PlayerState.properties,
    shares: Visibility.protect(Shares, { policy: sharesPolicy }),
    // How many shares the seat holds, stored so every seat may read it without reading the holdings
    // (rules-interpretations: Public counts are stored).
    shareCount: Type.Integer({ minimum: 0 })
})

export const SncfPlayerStateValidator = Compile(SncfPlayerState)

// A seat as a view shows it: another seat's holdings are absent until the end.
export const SncfProjectedPlayerState = Visibility.createProjectionSchema(SncfPlayerState)
export type SncfProjectedPlayerState = Type.Static<typeof SncfProjectedPlayerState>
const SncfProjectedPlayerStateValidator = Compile(SncfProjectedPlayerState)

export class HydratedSncfPlayerState
    extends Hydratable<typeof SncfProjectedPlayerState>
    implements SncfProjectedPlayerState
{
    declare playerId: string
    declare color: Color
    declare shares?: Shares
    declare shareCount: number

    constructor(data: SncfProjectedPlayerState) {
        super(data, SncfProjectedPlayerStateValidator)
    }

    sharesOf(railroadId: RailroadId): number {
        return knownShares(this)[railroadId] ?? 0
    }
}

// A seat's holdings, known to the seat itself, and to everyone once the game is over.
export function knownShares(player: SncfProjectedPlayerState): Shares {
    assertExists(player.shares, `The shares of ${player.playerId} are hidden in this view`)
    return player.shares
}

// The holding a seat has of the given cubes, one share each.
export function holdingOf(railroadIds: readonly RailroadId[]): Shares {
    const shares: Shares = {}
    for (const railroadId of railroadIds) {
        shares[railroadId] = (shares[railroadId] ?? 0) + 1
    }
    return shares
}
