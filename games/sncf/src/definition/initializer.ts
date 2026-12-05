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
import { boardMap } from '../data/boardMaps.js'
import type { MapId } from '../data/maps.js'
import { openingDraw } from '../data/playerCounts.js'
import {
    bagCubesPerRailroad,
    everyRailroad,
    RAILROAD_IDS,
    STARTING_TRACK_PER_RAILROAD
} from '../data/railroads.js'
import {
    CURRENT_SNCF_REVISION,
    HydratedSncfGameState,
    type SncfGameState,
    type SncfProjectedState,
    type Track
} from '../model/gameState.js'
import { holdingOf, type SncfPlayerState } from '../model/playerState.js'
import { RAILROAD_FREE_SEAT_COLORS, SIXTH_SEAT_COLOR } from './colors.js'
import { mapFromConfig } from './config.js'
import { SncfInfo } from './info.js'
import { MachineState } from './states.js'

export class SncfGameInitializer
    extends BaseGameInitializer<SncfProjectedState, HydratedSncfGameState>
    implements GameInitializer<SncfProjectedState, HydratedSncfGameState>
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

        // Setup: no railroad has points, and the boxes are filled from the bag after the draw.
        const mapId = mapFromConfig(game.config)
        const sncfGameState: SncfGameState = Object.assign(state, {
            players: orderedPlayers,
            machineState: MachineState.ChoosingAction,
            turnManager,
            sncfRevision: CURRENT_SNCF_REVISION,
            mapId,
            track: this.startingTrack(mapId, prng),
            boxes: everyRailroad(0),
            points: everyRailroad(0)
        })

        const hydrated = new HydratedSncfGameState(sncfGameState)
        this.dealOpeningDraw(hydrated)
        // Setup: the first seat holds the Locomotive and takes the first turn.
        const locomotivePlayerId = turnManager.turnOrder[0]
        assertExists(locomotivePlayerId, 'A game needs players')
        hydrated.turnManager.startTurn(locomotivePlayerId, state.actionCount)
        hydrated.activePlayerIds = [locomotivePlayerId]
        return hydrated
    }

    // Setup (France): one cube of each colour to the six Paris Suburbs at random, by the public
    // stream: where each railroad starts is seen by all. Germany has no start hexes.
    private startingTrack(mapId: MapId, prng: Prng): Track {
        const track: Track = {}
        if (STARTING_TRACK_PER_RAILROAD[mapId] === 0) {
            return track
        }
        const suburbs = boardMap(mapId).suburbHexIds()
        assert(
            suburbs.length === RAILROAD_IDS.length,
            `${mapId} needs a Paris Suburb for each railroad, not ${suburbs.length}`
        )
        const railroadIds = [...RAILROAD_IDS]
        shuffle(railroadIds, prng.random)
        suburbs.forEach((hexId, index) => {
            const railroadId = railroadIds[index]
            assertExists(railroadId, `No railroad for ${hexId}`)
            track[hexId] = [railroadId]
        })
        return track
    }

    // Setup: every cube but the markers and the suburb starts goes into the bag; each seat draws its
    // opening draw unseen, in seat order from the first seat, by the protected stream (the draw is
    // the game's one secret); the cubes left in the bag go into the boxes by colour.
    private dealOpeningDraw(state: HydratedSncfGameState) {
        const bag = RAILROAD_IDS.flatMap((railroadId) =>
            Array.from({ length: bagCubesPerRailroad(state.mapId) }, () => railroadId)
        )
        shuffle(bag, state.getProtectedPrng().random)
        const draw = openingDraw(state.players.length)
        for (const playerId of state.turnManager.turnOrder) {
            const player = state.getPlayerState(playerId)
            player.shares = holdingOf(bag.splice(0, draw))
            player.shareCount = draw
        }
        for (const railroadId of bag) {
            state.boxes[railroadId] += 1
        }
    }

    private initializePlayers(game: Game, prng: Prng): SncfPlayerState[] {
        const colors = [...RAILROAD_FREE_SEAT_COLORS]
        shuffle(colors, prng.random)
        colors.push(SIXTH_SEAT_COLOR)

        return game.players.map((player: Player, index: number) => ({
            playerId: player.id,
            color: colors[index],
            shares: {},
            shareCount: 0
        }))
    }
}
