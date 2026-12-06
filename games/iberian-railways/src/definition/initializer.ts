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
    CURRENT_IBERIAN_RAILWAYS_REVISION,
    HydratedIberianRailwaysGameState,
    type IberianRailwaysGameState
} from '../model/gameState.js'
import {
    HydratedIberianRailwaysPlayerState,
    type IberianRailwaysPlayerState
} from '../model/playerState.js'
import { RULE_TABLES } from '../data/ruleTables.js'
import { IberianRailwaysColors } from './colors.js'
import { IberianRailwaysInfo } from './info.js'
import { MachineState } from './states.js'

export class IberianRailwaysGameInitializer
    extends BaseGameInitializer<IberianRailwaysGameState, HydratedIberianRailwaysGameState>
    implements GameInitializer<IberianRailwaysGameState, HydratedIberianRailwaysGameState>
{
    readonly supportsStartingPositions = true

    initializeGameState(
        game: Game,
        state: UninitializedGameState,
        assignment?: StartingPositionAssignment
    ): HydratedIberianRailwaysGameState {
        const { minPlayers, maxPlayers } = IberianRailwaysInfo.metadata
        const playerCount = game.players.length
        assert(
            playerCount >= minPlayers && playerCount <= maxPlayers,
            `Iberian Railways takes ${minPlayers} to ${maxPlayers} players, not ${playerCount}`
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
        const iberianRailwaysGameState: IberianRailwaysGameState = Object.assign(state, {
            players: orderedPlayers,
            machineState: MachineState.ChoosingAction,
            turnManager,
            iberianRailwaysRevision: CURRENT_IBERIAN_RAILWAYS_REVISION,
            roundManager,
            track: [],
            buildLimit: RULE_TABLES.buildLimit.start,
            builtThisTurn: false,
            cards: {},
            out: []
        })

        const hydrated = new HydratedIberianRailwaysGameState(iberianRailwaysGameState)
        // The first seat of the drawn order starts (rules-interpretations.md, Start player).
        const [firstPlayerId] = turnManager.turnOrder
        assertExists(firstPlayerId, 'A game needs players')
        hydrated.turnManager.startTurn(firstPlayerId, state.actionCount)
        hydrated.activePlayerIds = [firstPlayerId]
        return hydrated
    }

    private initializePlayers(game: Game, prng: Prng): IberianRailwaysPlayerState[] {
        const colors = [...IberianRailwaysColors]
        shuffle(colors, prng.random)

        return game.players.map(
            (player: Player, index: number) =>
                new HydratedIberianRailwaysPlayerState({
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
