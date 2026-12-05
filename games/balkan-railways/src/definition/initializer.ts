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
import {
    CURRENT_BALKAN_RAILWAYS_REVISION,
    HydratedBalkanRailwaysGameState,
    type BalkanRailwaysGameState
} from '../model/gameState.js'
import {
    HydratedBalkanRailwaysPlayerState,
    type BalkanRailwaysPlayerState
} from '../model/playerState.js'
import { RULE_TABLES } from '../data/ruleTables.js'
import { BalkanRailwaysColors } from './colors.js'
import { BalkanRailwaysInfo } from './info.js'
import { MachineState } from './states.js'

export class BalkanRailwaysGameInitializer
    extends BaseGameInitializer<BalkanRailwaysGameState, HydratedBalkanRailwaysGameState>
    implements GameInitializer<BalkanRailwaysGameState, HydratedBalkanRailwaysGameState>
{
    readonly supportsStartingPositions = true

    initializeGameState(
        game: Game,
        state: UninitializedGameState,
        assignment?: StartingPositionAssignment
    ): HydratedBalkanRailwaysGameState {
        const { minPlayers, maxPlayers } = BalkanRailwaysInfo.metadata
        const playerCount = game.players.length
        assert(
            playerCount >= minPlayers && playerCount <= maxPlayers,
            `Balkan Railways takes ${minPlayers} to ${maxPlayers} players, not ${playerCount}`
        )

        const prng = new Prng(state.prng)
        const players = this.initializePlayers(game, prng)
        // The seat order is drawn at random; an assigned starting order replaces it after the
        // draw, so the colours match an unassigned game with the same seed.
        const turnManager = HydratedTurnManager.generate(players, prng.random, assignment)
        const orderedPlayers = turnManager.turnOrder.map((playerId) => {
            const player = players.find((candidate) => candidate.playerId === playerId)
            assertExists(player, `No player ${playerId} in the turn order`)
            return player
        })

        const roundManager = HydratedRoundManager.generate()
        roundManager.startRound(state.actionCount)

        // An empty board, the build limit at its start and every card open.
        const balkanRailwaysGameState: BalkanRailwaysGameState = Object.assign(state, {
            players: orderedPlayers,
            machineState: MachineState.ChoosingAction,
            turnManager,
            balkanRailwaysRevision: CURRENT_BALKAN_RAILWAYS_REVISION,
            roundManager,
            track: [],
            buildLimit: RULE_TABLES.buildLimit.start,
            builtThisTurn: false,
            cards: {},
            out: []
        })

        const hydrated = new HydratedBalkanRailwaysGameState(balkanRailwaysGameState)
        // The first seat of the drawn order starts (rules-interpretations.md, Start player).
        const [firstPlayerId] = turnManager.turnOrder
        assertExists(firstPlayerId, 'A game needs players')
        hydrated.turnManager.startTurn(firstPlayerId, state.actionCount)
        hydrated.activePlayerIds = [firstPlayerId]
        return hydrated
    }

    private initializePlayers(game: Game, prng: Prng): BalkanRailwaysPlayerState[] {
        const colors = [...BalkanRailwaysColors]
        shuffle(colors, prng.random)

        return game.players.map(
            (player: Player, index: number) =>
                new HydratedBalkanRailwaysPlayerState({
                    playerId: player.id,
                    color: colors[index],
                    // Nobody has money; each locomotive starts in the same box.
                    cash: 0,
                    loans: 0,
                    income: 0,
                    incomeMarkers: RULE_TABLES.startingIncomeMarkers,
                    lastAction: RULE_TABLES.startingActionSpace,
                    paidOffThisTurn: false
                })
        )
    }
}
