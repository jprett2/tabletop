import {
    assert,
    shuffle,
    type ExplorationPopulation,
    type GameAction,
    type GameExploration
} from '@tabletop/common'
import { isBuyShares } from '../actions/buyShares.js'
import { isSellShare } from '../actions/sellShare.js'
import { RAILROAD_IDS, type RailroadId } from '../data/railroads.js'
import { SncfGameStateValidator, type SncfProjectedState } from '../model/gameState.js'
import { holdingOf, type SncfProjectedPlayerState } from '../model/playerState.js'
import { sharesHeld } from '../rules/supply.js'

type Counts = Record<RailroadId, number>

function noCounts(): Counts {
    return {
        'railroad.red': 0,
        'railroad.blue': 0,
        'railroad.green': 0,
        'railroad.yellow': 0,
        'railroad.purple': 0,
        'railroad.black': 0
    }
}

export class SncfGameExploration implements GameExploration<SncfProjectedState> {
    // Play holds no randomness after the opening draw, so an explorer who sees everything explores
    // the table as it stands.
    createFromCanonicalState(state: SncfProjectedState): SncfProjectedState {
        return structuredClone(state)
    }

    // The holdings the view hides are dealt from the shares no visible seat holds, each colour's
    // count read from its box and the map, each hidden seat taking its public share count. The
    // public history bounds each hidden seat from below: it holds at least what it bought of a
    // colour, less what it sold of that colour since (Sell and Buy Stock).
    createFromProjectedState({
        state,
        actions,
        random
    }: ExplorationPopulation<SncfProjectedState>): SncfProjectedState {
        const sample = structuredClone(state)
        const hidden = sample.players.filter((player) => player.shares === undefined)
        const unseen = this.unseenShares(sample)
        const bounds = this.boundsFromHistory(actions)
        const known = new Map<string, RailroadId[]>()
        for (const player of hidden) {
            const bound = bounds.get(player.playerId) ?? noCounts()
            const held = RAILROAD_IDS.flatMap((railroadId) => {
                assert(
                    bound[railroadId] <= unseen[railroadId],
                    `The history shows more ${railroadId} held than the public counts allow`
                )
                unseen[railroadId] -= bound[railroadId]
                return Array.from({ length: bound[railroadId] }, () => railroadId)
            })
            assert(
                held.length <= player.shareCount,
                `The history shows ${player.playerId} holding more than its share count`
            )
            known.set(player.playerId, held)
        }
        const rest = RAILROAD_IDS.flatMap((railroadId) =>
            Array.from({ length: unseen[railroadId] }, () => railroadId)
        )
        shuffle(rest, random)
        for (const player of hidden) {
            const held = known.get(player.playerId) ?? []
            const dealt = rest.splice(0, player.shareCount - held.length)
            assert(
                held.length + dealt.length === player.shareCount,
                'Too few unseen shares for the hidden seats'
            )
            player.shares = holdingOf([...held, ...dealt])
        }
        assert(rest.length === 0, 'More unseen shares than the hidden seats hold')
        assert(
            SncfGameStateValidator.Check(sample),
            'Exploration must deal every seat a complete holding'
        )
        return sample
    }

    // Each colour's shares that no visible seat holds.
    private unseenShares(state: SncfProjectedState): Counts {
        const counts = noCounts()
        for (const railroadId of RAILROAD_IDS) {
            const seen = state.players.reduce(
                (sum, player) => sum + this.visibleSharesOf(player, railroadId),
                0
            )
            counts[railroadId] = sharesHeld(state, railroadId) - seen
            assert(
                counts[railroadId] >= 0,
                `The visible holdings exceed the shares of ${railroadId} held`
            )
        }
        return counts
    }

    // Sell and Buy Stock: each purchase is seen, colour and count, and so is each sale; a seat
    // holds at least what it bought of a colour, less one for each share of it sold since, and
    // never below none (its opening draw is unseen).
    private boundsFromHistory(actions: readonly GameAction[]): Map<string, Counts> {
        const bounds = new Map<string, Counts>()
        const boundOf = (playerId: string) => {
            const bound = bounds.get(playerId) ?? noCounts()
            bounds.set(playerId, bound)
            return bound
        }
        for (const action of actions) {
            if (isBuyShares(action)) {
                boundOf(action.playerId)[action.railroadId] += action.count
            } else if (isSellShare(action)) {
                const bound = boundOf(action.playerId)
                bound[action.railroadId] = Math.max(0, bound[action.railroadId] - 1)
            }
        }
        return bounds
    }

    private visibleSharesOf(player: SncfProjectedPlayerState, railroadId: RailroadId): number {
        return player.shares?.[railroadId] ?? 0
    }
}
