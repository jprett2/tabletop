import {
    BaseGameInitializer,
    assertExists,
    HydratedRoundManager,
    HydratedTurnManager,
    Prng,
    shuffle,
    type Game,
    type GameInitializer,
    type StartingPositionAssignment,
    type UninitializedGameState
} from '@tabletop/common'
import { AuctionKind } from '../model/auction.js'
import { startingCash } from '../model/economy.js'
import {
    CURRENT_SOUTHERN_PACIFIC_REVISION,
    HydratedSpGameState,
    type SpGameState
} from '../model/gameState.js'
import { HydratedSpPlayerState } from '../model/playerState.js'
import { RAILROAD_ORDER } from '../model/railroads.js'
import { openShareAuction } from '../model/shareAuctionRules.js'
import { SpColors } from './colors.js'
import { MachineState } from './states.js'

export class SpGameInitializer
    extends BaseGameInitializer<SpGameState, HydratedSpGameState>
    implements GameInitializer<SpGameState, HydratedSpGameState>
{
    readonly supportsStartingPositions = true

    initializeGameState(
        game: Game,
        state: UninitializedGameState,
        assignment?: StartingPositionAssignment
    ): HydratedSpGameState {
        const prng = new Prng(state.prng)
        const colors = [...SpColors]
        shuffle(colors, prng.random)
        const cash = startingCash(game.players.length)
        const players = game.players.map(
            (player, index) =>
                new HydratedSpPlayerState({ playerId: player.id, color: colors[index], cash })
        )
        const turnManager = HydratedTurnManager.generate(players, prng.random, assignment)
        const [startPlayerId] = turnManager.turnOrder
        const spState: SpGameState = Object.assign(state, {
            players: turnManager.turnOrder.map((playerId) => {
                const player = players.find((candidate) => candidate.playerId === playerId)
                assertExists(player, `No player ${playerId} in the turn order`)
                return player
            }),
            machineState: MachineState.InitialAuction,
            turnManager,
            roundManager: HydratedRoundManager.generate(),
            southernPacificRevision: CURRENT_SOUTHERN_PACIFIC_REVISION,
            railroads: RAILROAD_ORDER.map((id) => ({ id, treasury: 0, owners: [] })),
            links: [],
            startPlayerId
        })
        const hydrated = new HydratedSpGameState(spState)
        openShareAuction(hydrated, {
            kind: AuctionKind.InitialAuction,
            railroadId: RAILROAD_ORDER[0],
            openerId: startPlayerId
        })
        hydrated.turnManager.startTurn(startPlayerId, hydrated.actionCount)
        return hydrated
    }
}
