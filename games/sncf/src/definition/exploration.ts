import { assert, shuffle, type ExplorationPopulation, type GameExploration } from '@tabletop/common'
import { RAILROAD_IDS, type RailroadId } from '../data/railroads.js'
import { SncfGameStateValidator, type SncfProjectedState } from '../model/gameState.js'
import type { Shares, SncfProjectedPlayerState } from '../model/playerState.js'
import { sharesHeld } from '../rules/supply.js'

export class SncfGameExploration implements GameExploration<SncfProjectedState> {
    // Play holds no randomness after the opening draw, so an explorer who sees everything explores
    // the table as it stands.
    createFromCanonicalState(state: SncfProjectedState): SncfProjectedState {
        return structuredClone(state)
    }

    // The holdings the view hides are dealt from the shares no visible seat holds, each colour's
    // count read from its box and the map, each hidden seat taking its public share count.
    createFromProjectedState({
        state,
        random
    }: ExplorationPopulation<SncfProjectedState>): SncfProjectedState {
        const sample = structuredClone(state)
        const hidden = sample.players.filter((player) => player.shares === undefined)
        const unseen = this.unseenShares(sample)
        shuffle(unseen, random)
        for (const player of hidden) {
            const dealt = unseen.splice(0, player.shareCount)
            assert(dealt.length === player.shareCount, 'Too few unseen shares for the hidden seats')
            player.shares = this.holdingOf(dealt)
        }
        assert(unseen.length === 0, 'More unseen shares than the hidden seats hold')
        assert(
            SncfGameStateValidator.Check(sample),
            'Exploration must deal every seat a complete holding'
        )
        return sample
    }

    private unseenShares(state: SncfProjectedState): RailroadId[] {
        return RAILROAD_IDS.flatMap((railroadId) => {
            const seen = state.players.reduce(
                (sum, player) => sum + this.visibleSharesOf(player, railroadId),
                0
            )
            const count = sharesHeld(state, railroadId) - seen
            assert(count >= 0, `The visible holdings exceed the shares of ${railroadId} held`)
            return Array.from({ length: count }, () => railroadId)
        })
    }

    private visibleSharesOf(player: SncfProjectedPlayerState, railroadId: RailroadId): number {
        return player.shares?.[railroadId] ?? 0
    }

    private holdingOf(railroadIds: readonly RailroadId[]): Shares {
        const shares: Shares = {}
        for (const railroadId of railroadIds) {
            shares[railroadId] = (shares[railroadId] ?? 0) + 1
        }
        return shares
    }
}
