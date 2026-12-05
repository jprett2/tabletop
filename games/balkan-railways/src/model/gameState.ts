import {
    assertExists,
    GameResult,
    GameState,
    HydratableGameState,
    HydratedRoundManager,
    HydratedTurnManager,
    PrngState,
    RoundManager
} from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { BALKAN_MAP } from '../data/balkanMap.js'
import { BUSINESS_INTERESTS, CardId } from '../data/cards.js'
import { HexId } from '../data/hexes.js'
import { RULE_TABLES } from '../data/ruleTables.js'
import { MachineState } from '../definition/states.js'
import { incomeAfterRaise, type IncomeRaise } from '../rules/income.js'
import { paymentLoans } from '../rules/money.js'
import { scoreGame, type GameScore } from '../rules/scoring.js'
import { supplyOf } from '../rules/supply.js'
import { BalkanRailwaysPlayerState, HydratedBalkanRailwaysPlayerState } from './playerState.js'

export const CURRENT_BALKAN_RAILWAYS_REVISION = 1

// One player's cube in a hex. `order` counts placements over the whole game, so within a hex
// the lower order arrived first.
export type TrackCube = Type.Static<typeof TrackCube>
export const TrackCube = Type.Object({
    hexId: HexId,
    playerId: Type.String(),
    order: Type.Integer({ minimum: 1 })
})

// A bought Business Interest: its holder, and face down once it has paid or can no longer pay.
// A card nobody has bought is absent.
export type CardHolding = Type.Static<typeof CardHolding>
export const CardHolding = Type.Object({
    playerId: Type.String(),
    faceUp: Type.Boolean()
})

// A player's connected set of cubes, derived from the track and never stored but in a claim.
export type Railway = Type.Static<typeof Railway>
export const Railway = Type.Object({
    playerId: Type.String(),
    hexIds: Type.Array(HexId, { minItems: 1, uniqueItems: true })
})

// A railway named by its owner and a hex where it holds a cube.
export type RailwayRef = Type.Static<typeof RailwayRef>
export const RailwayRef = Type.Object({
    playerId: Type.String(),
    hexId: HexId
})

// Paid once a game: who picked the route, and its railways from Trieste to Istanbul as their
// cubes stood when it was picked, so a later merge or extension does not change the claim.
export type OrientExpressClaim = Type.Static<typeof OrientExpressClaim>
export const OrientExpressClaim = Type.Object({
    playerId: Type.String(),
    route: Type.Array(Railway, { minItems: 1 })
})

function cubesOnBoardHexes(track: readonly TrackCube[]): boolean {
    return track.every((cube) => BALKAN_MAP.hasHex(cube.hexId))
}

// A player holds at most one cube in a hex, and no two placements share an order.
function cubesDistinct(track: readonly TrackCube[]): boolean {
    const hexCubes = new Set(track.map((cube) => `${cube.playerId}|${cube.hexId}`))
    const orders = new Set(track.map((cube) => cube.order))
    return hexCubes.size === track.length && orders.size === track.length
}

function cardsKnown(cards: Readonly<Record<string, unknown>>): boolean {
    return Object.keys(cards).every((cardId) =>
        BUSINESS_INTERESTS.some((card) => card.id === cardId)
    )
}

export type BalkanRailwaysGameState = Type.Static<typeof BalkanRailwaysGameState>
export const BalkanRailwaysGameState = Type.Refine(
    Type.Refine(
        Type.Refine(
            Type.Evaluate(
                Type.Intersect([
                    Type.Omit(GameState, ['players', 'machineState']),
                    Type.Object({
                        players: Type.Array(BalkanRailwaysPlayerState),
                        machineState: Type.Enum(MachineState),
                        // A state from a later revision than this code knows is refused.
                        balkanRailwaysRevision: Type.Integer({
                            minimum: 1,
                            maximum: CURRENT_BALKAN_RAILWAYS_REVISION
                        }),
                        roundManager: RoundManager,
                        track: Type.Array(TrackCube),
                        buildLimit: Type.Integer({
                            minimum: RULE_TABLES.buildLimit.start,
                            maximum: RULE_TABLES.buildLimit.maximum
                        }),
                        // Whether the current turn has placed a cube; the build limit rises after
                        // such a turn.
                        builtThisTurn: Type.Boolean(),
                        cards: Type.Record(CardId, CardHolding),
                        // Removed players, in the order they went out.
                        out: Type.Array(Type.String(), { uniqueItems: true }),
                        orientExpress: Type.Optional(OrientExpressClaim)
                    })
                ])
            ),
            (state) => cubesOnBoardHexes(state.track),
            'track lies only in hexes of the board'
        ),
        (state) => cubesDistinct(state.track),
        'a player holds one cube in a hex, and placements have distinct orders'
    ),
    (state) => cardsKnown(state.cards),
    'cards are Business Interests of the game'
)

export const BalkanRailwaysGameStateValidator = Compile(BalkanRailwaysGameState)

export class HydratedBalkanRailwaysGameState
    extends HydratableGameState<typeof BalkanRailwaysGameState, HydratedBalkanRailwaysPlayerState>
    implements BalkanRailwaysGameState
{
    declare id: string
    declare gameId: string
    declare prng: PrngState
    declare activePlayerIds: string[]
    declare actionCount: number
    declare actionChecksum: number
    declare players: HydratedBalkanRailwaysPlayerState[]
    declare turnManager: HydratedTurnManager
    declare machineState: MachineState
    declare result?: GameResult
    declare winningPlayerIds: string[]
    declare balkanRailwaysRevision: number
    declare roundManager: HydratedRoundManager
    declare track: TrackCube[]
    declare buildLimit: number
    declare builtThisTurn: boolean
    declare cards: Record<CardId, CardHolding>
    declare out: string[]
    declare orientExpress?: OrientExpressClaim

    constructor(data: BalkanRailwaysGameState) {
        super(data, BalkanRailwaysGameStateValidator)
        this.players = data.players.map((player) => new HydratedBalkanRailwaysPlayerState(player))
        this.roundManager = new HydratedRoundManager(data.roundManager)
    }

    turnPlayerId(): string {
        const turn = this.turnManager.currentTurn()
        assertExists(turn, 'No turn is in progress')
        return turn.playerId
    }

    // The round in progress, from the round manager.
    currentRoundNumber(): number {
        const round = this.roundManager.currentRound
        assertExists(round, 'No round is in progress')
        return round.number
    }

    // The player's cubes not on the board or a track.
    supplyOf(playerId: string): number {
        return supplyOf(this.track, this.getPlayerState(playerId))
    }

    // The players not removed, in turn order.
    remainingPlayerIds(): string[] {
        return this.turnManager.turnOrder.filter((playerId) => !this.out.includes(playerId))
    }

    // The check at the end of every turn: the game ends once any player, removed or not, has no
    // supply cube, or fewer than two players are left (rules-interpretations.md, End of the game).
    gameEnds(): boolean {
        return (
            this.players.some((player) => this.supplyOf(player.playerId) === 0) ||
            this.remainingPlayerIds().length < 2
        )
    }

    // The awards, victory points and ranking as the game stands.
    score(): GameScore {
        return scoreGame(BALKAN_MAP, this)
    }

    // Pays from cash, taking the fewest loans that cover the payment first; returns the loans
    // taken.
    pay(playerId: string, amount: number): number {
        const player = this.getPlayerState(playerId)
        const loans = paymentLoans(player.cash, player.loans, amount)
        assertExists(loans, `${playerId} cannot pay $${amount} without a 17th loan`)
        player.loans += loans
        player.cash += loans * RULE_TABLES.loanAmount - amount
        return loans
    }

    // Each cube placed after every cube already on the board.
    placeCubes(playerId: string, hexIds: readonly HexId[]) {
        const lastOrder = Math.max(0, ...this.track.map((cube) => cube.order))
        this.track.push(
            ...hexIds.map((hexId, index) => ({ hexId, playerId, order: lastOrder + index + 1 }))
        )
    }

    turnCardsFaceDown(cardIds: readonly CardId[]) {
        for (const cardId of cardIds) {
            const holding = this.cards[cardId]
            assertExists(holding, `Nobody holds ${cardId}`)
            holding.faceUp = false
        }
    }

    // The only way income changes, so the markers it takes from the supply always match it.
    raiseIncome(playerId: string, amount: number): IncomeRaise {
        const player = this.getPlayerState(playerId)
        const raise = incomeAfterRaise(player, this.supplyOf(playerId), amount)
        player.income = raise.income
        player.incomeMarkers = raise.incomeMarkers
        return raise
    }
}
