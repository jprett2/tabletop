import {
    ActionSource,
    GameEngine,
    PlayerStatus,
    assertExists,
    type Game,
    type GameAction
} from '@tabletop/common'
import { RailroadId } from '../components/railroads.js'
import { ActionType } from '../definition/actions.js'
import { Definition } from '../definition/definition.js'
import { TexasPacificRuntime } from '../definition/runtime.js'
import {
    HydratedTexasPacificGameState,
    ShareAuctionKind,
    type TexasPacificGameState
} from '../model/gameState.js'

export const engine = new GameEngine(TexasPacificRuntime)
export const masterSeed = '0123456789abcdef0123456789abcdef'

export const SEATS = ['Dana', 'Rhys', 'Ann', 'Tovah', 'Imre', 'Bea'] as const

export function createGame(count: number): Game {
    return TexasPacificRuntime.initializer.initializeGame(
        {
            id: 'texas-pacific-test',
            typeId: Definition.info.id,
            ownerId: 'owner',
            seed: 11,
            config: {},
            players: SEATS.slice(0, count).map((name) => ({
                id: name.toLowerCase(),
                name,
                isHuman: true,
                status: PlayerStatus.Joined
            }))
        },
        Definition
    )
}

type ActionFields = Record<string, unknown> & { type: ActionType }

export type InitialPrices = Partial<Record<RailroadId, [playerId: string, price: number]>>

export class Table {
    readonly game: Game
    state: TexasPacificGameState
    processed: GameAction[] = []

    constructor(count: number, seed = masterSeed) {
        this.game = createGame(count)
        this.state = engine.startGame(this.game, { masterSeed: seed }).initialState
    }

    get hydrated(): HydratedTexasPacificGameState {
        return new HydratedTexasPacificGameState(structuredClone(this.state))
    }

    get active(): string {
        const [playerId] = this.state.activePlayerIds
        assertExists(playerId, `Nobody is active in ${this.state.machineState}`)
        return playerId
    }

    seat(index: number): string {
        const playerId = this.state.players[index]?.playerId
        assertExists(playerId, 'No such seat')
        return playerId
    }

    cash(playerId: string): number {
        return this.hydrated.getPlayerState(playerId).cash
    }

    lastAction(): GameAction {
        const action = this.processed.at(-1)
        assertExists(action, 'No action has been processed')
        return action
    }

    act(playerId: string, fields: ActionFields): GameAction[] {
        const action = {
            id: `a${this.state.actionCount}`,
            gameId: this.state.gameId,
            source: ActionSource.User,
            playerId,
            ...fields
        }
        const result = engine.executeCanonicalAction({ game: this.game, state: this.state, action })
        this.state = result.updatedState
        this.processed.push(...result.processedActions)
        return result.processedActions
    }

    edit(change: (state: HydratedTexasPacificGameState) => void) {
        const hydrated = this.hydrated
        change(hydrated)
        this.state = hydrated.dehydrate()
    }

    bid(amount: number): GameAction[] {
        return this.act(this.active, { type: ActionType.PlaceBid, amount })
    }

    pass(): GameAction[] {
        return this.act(this.active, { type: ActionType.PassBid })
    }

    // Each listed buyer bids the price when their turn to bid comes; everyone else passes.
    playInitialAuctions(prices: InitialPrices = {}) {
        while (this.state.shareAuction?.kind === ShareAuctionKind.Initial) {
            const auction = this.state.shareAuction
            const [buyerId, price] = prices[auction.railroadId] ?? []
            if (this.active === buyerId && !this.hydrated.bidding().hasBid) {
                this.bid(price ?? 0)
            } else {
                this.pass()
            }
        }
    }
}

// Four players, each buying one initial certificate at its minimum; the first seat buys the
// GH&H's and takes the first turn.
export function openedTable(): Table {
    const table = new Table(4)
    table.playInitialAuctions({
        [RailroadId.GHH]: [table.seat(0), 3],
        [RailroadId.KATY]: [table.seat(1), 4],
        [RailroadId.MP]: [table.seat(2), 5],
        [RailroadId.SP]: [table.seat(3), 6]
    })
    return table
}

// A railroad's certificates sold, from the holder of each: `holdings(dana, rhys, dana)` is two
// for Dana and one for Rhys.
export function holdings(...playerIds: string[]): Record<string, number> {
    const shares: Record<string, number> = {}
    for (const playerId of playerIds) shares[playerId] = (shares[playerId] ?? 0) + 1
    return shares
}
