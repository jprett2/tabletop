import {
    BaseGameInitializer,
    HydratedTurnManager,
    Prng,
    assert,
    assertExists,
    shuffle,
    type Game,
    type GameInitializer,
    type Player,
    type StartingPositionAssignment,
    type UninitializedGameState
} from '@tabletop/common'
import { MAP_RULES } from '../data/maps.js'
import { isPlayerCount, STARTING_CASH } from '../data/playerCounts.js'
import { drawExtraStarter, initialRailroads, initialShares } from '../rules/setup.js'
import { playedBoard } from '../model/boards.js'
import {
    CURRENT_GULF_MOBILE_OHIO_REVISION,
    HydratedGulfMobileOhioGameState,
    type GulfMobileOhioGameState
} from '../model/gameState.js'
import {
    HydratedGulfMobileOhioPlayerState,
    type GulfMobileOhioPlayerState
} from '../model/playerState.js'
import { GulfMobileOhioColors } from './colors.js'
import { mapFromConfig } from './config.js'
import { GulfMobileOhioInfo } from './info.js'
import { MachineState } from './states.js'

export class GulfMobileOhioGameInitializer
    extends BaseGameInitializer<GulfMobileOhioGameState, HydratedGulfMobileOhioGameState>
    implements GameInitializer<GulfMobileOhioGameState, HydratedGulfMobileOhioGameState>
{
    readonly supportsStartingPositions = true

    initializeGameState(
        game: Game,
        state: UninitializedGameState,
        assignment?: StartingPositionAssignment
    ): HydratedGulfMobileOhioGameState {
        // Players: 3 to 5 (rules-interpretations: Players and money).
        const { minPlayers, maxPlayers } = GulfMobileOhioInfo.metadata
        const playerCount = game.players.length
        assert(
            isPlayerCount(playerCount),
            `Gulf, Mobile & Ohio takes ${minPlayers} to ${maxPlayers} players, not ${playerCount}`
        )

        const prng = new Prng(state.prng)
        const players = this.initializePlayers(game, prng, STARTING_CASH[playerCount])
        // Setup: the start player is drawn at random from the public stream, and play goes
        // clockwise from there (rules-interpretations: Start player). An assigned starting order
        // replaces the draw, position zero first.
        const turnManager = HydratedTurnManager.generate(players, prng.random, assignment)
        const orderedPlayers = turnManager.turnOrder.map((playerId) => {
            const player = players.find((candidate) => candidate.playerId === playerId)
            assertExists(player, `No player ${playerId} in the turn order`)
            return player
        })

        // The map chosen at creation (rules-interpretations: Maps).
        const mapId = mapFromConfig(game.config)
        const board = playedBoard(mapId)
        const rules = MAP_RULES[mapId]
        const extraStarterId = drawExtraStarter(board, rules, this.protectedRandom(state))
        const gulfMobileOhioGameState: GulfMobileOhioGameState = Object.assign(state, {
            players: orderedPlayers,
            machineState: MachineState.ChoosingAction,
            turnManager,
            gulfMobileOhioRevision: CURRENT_GULF_MOBILE_OHIO_REVISION,
            mapId,
            track: {},
            railroads: initialRailroads(board, extraStarterId),
            shares: initialShares(board),
            saleMarker: 0,
            consecutivePasses: 0,
            firstCharterForced: rules.forcedFirstCharter !== undefined,
            ...(extraStarterId === undefined ? {} : { extraStarterId })
        })

        const hydrated = new HydratedGulfMobileOhioGameState(gulfMobileOhioGameState)
        const firstPlayerId = turnManager.turnOrder[0]
        assertExists(firstPlayerId, 'A game needs players')
        hydrated.turnManager.startTurn(firstPlayerId, state.actionCount)
        hydrated.activePlayerIds = [firstPlayerId]
        return hydrated
    }

    // Setup: a map's extra random starter is drawn from the protected stream, so the public draws
    // above leave it alone. Read only when drawn.
    private protectedRandom(state: UninitializedGameState): () => number {
        return () => {
            assertExists(
                state.protectedPrng,
                'Drawing a starting railroad requires protected randomness'
            )
            return new Prng(state.protectedPrng).random()
        }
    }

    private initializePlayers(game: Game, prng: Prng, cash: number): GulfMobileOhioPlayerState[] {
        const colors = [...GulfMobileOhioColors]
        shuffle(colors, prng.random)

        return game.players.map(
            (player: Player, index: number) =>
                new HydratedGulfMobileOhioPlayerState({
                    playerId: player.id,
                    color: colors[index],
                    cash,
                    vp: 0
                })
        )
    }
}
