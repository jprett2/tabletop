import {
    assert,
    assertExists,
    BaseGameInitializer,
    HydratedTurnManager,
    Prng,
    shuffle,
    type Game,
    type GameInitializer,
    type Player,
    type StartingPositionAssignment,
    type UninitializedGameState
} from '@tabletop/common'
import {
    CURRENT_SNCF_REVISION,
    HydratedSncfGameState,
    type SncfGameState
} from '../model/gameState.js'
import { HydratedSncfPlayerState, type SncfPlayerState } from '../model/playerState.js'
import { CUBES_PER_RAILROAD, everyRailroad, MARKERS_PER_RAILROAD } from '../data/railroads.js'
import { RAILROAD_FREE_SEAT_COLORS, SIXTH_SEAT_COLOR } from './colors.js'
import { mapFromConfig } from './config.js'
import { SncfInfo } from './info.js'
import { MachineState } from './states.js'

export class SncfGameInitializer
    extends BaseGameInitializer<SncfGameState, HydratedSncfGameState>
    implements GameInitializer<SncfGameState, HydratedSncfGameState>
{
    readonly supportsStartingPositions = true

    initializeGameState(
        game: Game,
        state: UninitializedGameState,
        assignment?: StartingPositionAssignment
    ): HydratedSncfGameState {
        // Setup: the opening draw and stock limit tables cover three to six players.
        const { minPlayers, maxPlayers } = SncfInfo.metadata
        const playerCount = game.players.length
        assert(
            playerCount >= minPlayers && playerCount <= maxPlayers,
            `SNCF takes ${minPlayers} to ${maxPlayers} players, not ${playerCount}`
        )

        const prng = new Prng(state.prng)
        const players = this.initializePlayers(game, prng)
        const turnManager = HydratedTurnManager.generate(players, prng.random, assignment)
        const orderedPlayers = turnManager.turnOrder.map((playerId) => {
            const player = players.find((candidate) => candidate.playerId === playerId)
            assertExists(player, `No player ${playerId} in the turn order`)
            return player
        })

        // Setup: every cube but the marker starts in its railroad's box, and no railroad has
        // points. The suburb starts and the opening draw take theirs from the boxes.
        const sncfGameState: SncfGameState = Object.assign(state, {
            players: orderedPlayers,
            machineState: MachineState.ChoosingAction,
            turnManager,
            sncfRevision: CURRENT_SNCF_REVISION,
            mapId: mapFromConfig(game.config),
            track: {},
            boxes: everyRailroad(CUBES_PER_RAILROAD - MARKERS_PER_RAILROAD),
            points: everyRailroad(0)
        })

        const hydrated = new HydratedSncfGameState(sncfGameState)
        // Setup: the first seat holds the Locomotive and takes the first turn.
        const locomotivePlayerId = turnManager.turnOrder[0]
        assertExists(locomotivePlayerId, 'A game needs players')
        hydrated.turnManager.startTurn(locomotivePlayerId, state.actionCount)
        hydrated.activePlayerIds = [locomotivePlayerId]
        return hydrated
    }

    private initializePlayers(game: Game, prng: Prng): SncfPlayerState[] {
        const colors = [...RAILROAD_FREE_SEAT_COLORS]
        shuffle(colors, prng.random)
        colors.push(SIXTH_SEAT_COLOR)

        return game.players.map(
            (player: Player, index: number) =>
                new HydratedSncfPlayerState({
                    playerId: player.id,
                    color: colors[index],
                    shares: {},
                    shareCount: 0
                })
        )
    }
}
