import {
    BaseGameInitializer,
    HydratedRoundManager,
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
import { isPlayerCount, MINE_TRACK_LENGTH, type PlayerCount } from '../data/playerCounts.js'
import {
    CURRENT_COLORADO_MIDLAND_REVISION,
    emptyMineTrack,
    HydratedColoradoMidlandGameState,
    type ColoradoMidlandGameState
} from '../model/gameState.js'
import {
    HydratedColoradoMidlandPlayerState,
    type ColoradoMidlandPlayerState
} from '../model/playerState.js'
import { dealClaims } from '../rules/deal.js'
import { ColoradoMidlandColors } from './colors.js'
import { ColoradoMidlandInfo } from './info.js'
import { MachineState } from './states.js'

export class ColoradoMidlandGameInitializer
    extends BaseGameInitializer<ColoradoMidlandGameState, HydratedColoradoMidlandGameState>
    implements GameInitializer<ColoradoMidlandGameState, HydratedColoradoMidlandGameState>
{
    readonly supportsStartingPositions = true

    initializeGameState(
        game: Game,
        state: UninitializedGameState,
        assignment?: StartingPositionAssignment
    ): HydratedColoradoMidlandGameState {
        // Players: 3 to 5 (rules-interpretations: Players).
        const { minPlayers, maxPlayers } = ColoradoMidlandInfo.metadata
        const playerCount = game.players.length
        assert(
            isPlayerCount(playerCount),
            `Colorado Midland takes ${minPlayers} to ${maxPlayers} players, not ${playerCount}`
        )

        const prng = new Prng(state.prng)
        const players = this.initializePlayers(game, prng)
        // Setup: the First Player is drawn at random from the public stream. An assigned starting
        // order replaces the draw, position zero first, and every other draw matches an unassigned
        // game with the same seed.
        const turnManager = HydratedTurnManager.generate(players, prng.random, assignment)
        const orderedPlayers = turnManager.turnOrder.map((playerId) => {
            const player = players.find((candidate) => candidate.playerId === playerId)
            assertExists(player, `No player ${playerId} in the turn order`)
            return player
        })

        const deal = this.deal(playerCount, state)
        orderedPlayers.forEach((player, seat) => {
            player.holdings = deal.holdings[seat]
        })

        const roundManager = HydratedRoundManager.generate()
        roundManager.startRound(state.actionCount)

        const coloradoMidlandGameState: ColoradoMidlandGameState = Object.assign(state, {
            players: orderedPlayers,
            // Setup: the First Player picks the first railroad before the Mine Track is filled.
            machineState: MachineState.ChoosingFirstRailroad,
            turnManager,
            coloradoMidlandRevision: CURRENT_COLORADO_MIDLAND_REVISION,
            roundManager,
            track: {},
            railroads: [],
            declinedTakeover: [],
            mineTrack: emptyMineTrack(MINE_TRACK_LENGTH[playerCount]),
            replacementOrder: [],
            setAside: deal.setAside,
            discards: {},
            endTriggers: []
        })

        const hydrated = new HydratedColoradoMidlandGameState(coloradoMidlandGameState)
        const firstPlayerId = turnManager.turnOrder[0]
        assertExists(firstPlayerId, 'A game needs players')
        hydrated.turnManager.startTurn(firstPlayerId, state.actionCount)
        hydrated.activePlayerIds = [firstPlayerId]
        return hydrated
    }

    // Setup: the claims are shuffled from the protected stream, so the public draws above leave the
    // deal alone.
    private deal(playerCount: PlayerCount, state: UninitializedGameState) {
        assertExists(state.protectedPrng, 'Dealing the claims requires protected randomness')
        return dealClaims(playerCount, new Prng(state.protectedPrng).random)
    }

    private initializePlayers(game: Game, prng: Prng): ColoradoMidlandPlayerState[] {
        const colors = [...ColoradoMidlandColors]
        shuffle(colors, prng.random)

        return game.players.map(
            (player: Player, index: number) =>
                new HydratedColoradoMidlandPlayerState({
                    playerId: player.id,
                    color: colors[index],
                    vp: 0,
                    holdings: {}
                })
        )
    }
}
