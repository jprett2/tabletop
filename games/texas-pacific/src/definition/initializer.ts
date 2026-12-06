import {
    BaseGameInitializer,
    HydratedRoundManager,
    HydratedTurnManager,
    Prng,
    assertExists,
    pickRandom,
    shuffle,
    type Game,
    type GameInitializer,
    type StartingPositionAssignment,
    type UninitializedGameState
} from '@tabletop/common'
import { HexKind, MAP_HEXES } from '../components/map.js'
import {
    OPENING_AUCTION_ORDER,
    RAILROADS,
    RailroadId,
    type RailroadDefinition
} from '../components/railroads.js'
import { Decision, startingCash } from '../components/rules.js'
import {
    HydratedTexasPacificGameState,
    ShareAuctionKind,
    type TexasPacificGameState
} from '../model/gameState.js'
import { HydratedTexasPacificPlayerState } from '../model/playerState.js'
import type { RailroadState } from '../model/railroadState.js'
import { openShareAuction } from '../model/shareAuction.js'
import { TexasPacificColors } from './colors.js'
import { MachineState } from './states.js'

export class TexasPacificGameInitializer
    extends BaseGameInitializer<TexasPacificGameState, HydratedTexasPacificGameState>
    implements GameInitializer<TexasPacificGameState, HydratedTexasPacificGameState>
{
    readonly supportsStartingPositions = true

    initializeGameState(
        game: Game,
        state: UninitializedGameState,
        assignment?: StartingPositionAssignment
    ): HydratedTexasPacificGameState {
        const prng = new Prng(state.prng)
        const colors = [...TexasPacificColors]
        shuffle(colors, prng.random)
        const cash = startingCash(game.players.length)
        const players = game.players.map(
            (player, index) =>
                new HydratedTexasPacificPlayerState({
                    playerId: player.id,
                    color: colors[index],
                    cash,
                    ranches: 0
                })
        )
        const turnManager = HydratedTurnManager.generate(players, prng.random, assignment)
        const texasPacificState: TexasPacificGameState = Object.assign(state, {
            players: turnManager.turnOrder.map((playerId) => {
                const player = players.find((candidate) => candidate.playerId === playerId)
                assertExists(player, `No player ${playerId} in the seat order`)
                return player
            }),
            machineState: MachineState.ShareBidding,
            turnManager,
            railroads: RAILROADS.map((railroad) => this.startingRailroad(railroad)),
            decisions: { [Decision.Stock]: 0, [Decision.Ranch]: 0, [Decision.Track]: 0 },
            ranchesOnMap: MAP_HEXES.filter((hex) => hex.kind === HexKind.Ranch).map(
                (hex) => hex.id
            ),
            firstBidderId: pickRandom(turnManager.turnOrder, prng.random),
            rounds: HydratedRoundManager.generate()
        })
        const hydrated = new HydratedTexasPacificGameState(texasPacificState)
        this.openFirstAuction(hydrated)
        return hydrated
    }

    // Initial auctions: the GH&H's certificate is sold first, opened by the drawn first bidder.
    private openFirstAuction(state: HydratedTexasPacificGameState) {
        const [firstRailroadId] = OPENING_AUCTION_ORDER
        assertExists(firstRailroadId, 'The initial auctions sell some railroad')
        openShareAuction(state, ShareAuctionKind.Initial, firstRailroadId, state.firstBidderId)
        const bidderId = state.bidding().currentBidderId
        assertExists(bidderId, 'The first initial auction has a bidder')
        state.activePlayerIds = [bidderId]
    }

    // Setup: the T&P's cubes and certificates wait until it opens.
    private startingRailroad(railroad: RailroadDefinition): RailroadState {
        const opensLater = railroad.id === RailroadId.TP
        return {
            id: railroad.id,
            treasury: 0,
            shares: {},
            track: opensLater ? [] : [railroad.startHexId],
            wentWest: false
        }
    }
}
