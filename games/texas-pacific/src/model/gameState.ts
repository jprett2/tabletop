import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import {
    GameResult,
    GameState,
    HydratableGameState,
    HydratedRoundManager,
    HydratedTurnManager,
    PassableBidding,
    PrngState,
    RoundManager,
    SimpleAuction,
    assertExists,
    type RandomState
} from '@tabletop/common'
import { MachineState } from '../definition/states.js'
import { RailroadId } from '../components/railroads.js'
import { DECISION_STEPS_TO_END, Decision } from '../components/rules.js'
import { HydratedTexasPacificPlayerState, TexasPacificPlayerState } from './playerState.js'
import { roundsPlayed } from './endCheck.js'
import { findRailroad, isOpen } from './network.js'
import { RailroadState } from './railroadState.js'

export enum ShareAuctionKind {
    Initial = 'Initial',
    Stock = 'Stock',
    Opening = 'Opening'
}

export type ShareAuction = Type.Static<typeof ShareAuction>
export const ShareAuction = Type.Object({
    kind: Type.Enum(ShareAuctionKind),
    railroadId: Type.Enum(RailroadId),
    bidding: SimpleAuction
})

// The Track Decision under way: the railroad it builds for and the hexes built so far.
export type TrackDecision = Type.Static<typeof TrackDecision>
export const TrackDecision = Type.Object({
    railroadId: Type.Enum(RailroadId),
    built: Type.Array(Type.String())
})

function decisionMarker(decision: Decision) {
    return Type.Integer({ minimum: 0, maximum: DECISION_STEPS_TO_END[decision] })
}

export type DecisionMarkers = Type.Static<typeof DecisionMarkers>
export const DecisionMarkers = Type.Object({
    [Decision.Stock]: decisionMarker(Decision.Stock),
    [Decision.Ranch]: decisionMarker(Decision.Ranch),
    [Decision.Track]: decisionMarker(Decision.Track)
})

export type TexasPacificGameState = Type.Static<typeof TexasPacificGameState>
export const TexasPacificGameState = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameState, ['players', 'machineState']),
        Type.Object({
            players: Type.Array(TexasPacificPlayerState),
            machineState: Type.Enum(MachineState),
            railroads: Type.Array(RailroadState),
            decisions: DecisionMarkers,
            // The ranch hexes still holding their Ranch marker.
            ranchesOnMap: Type.Array(Type.String()),
            // Drawn at setup: the player who opens the GH&H auction (rulings: the first bidder).
            firstBidderId: Type.String(),
            shareAuction: Type.Optional(ShareAuction),
            trackDecision: Type.Optional(TrackDecision),
            // One round ends with each General Dividends; the first starts with the first turn.
            rounds: RoundManager
        })
    ])
)

export const TexasPacificGameStateValidator = Compile(TexasPacificGameState)

export class HydratedTexasPacificGameState
    extends HydratableGameState<typeof TexasPacificGameState, HydratedTexasPacificPlayerState>
    implements TexasPacificGameState
{
    declare id: string
    declare gameId: string
    declare prng: PrngState
    declare protectedPrng?: RandomState
    declare activePlayerIds: string[]
    declare actionCount: number
    declare actionChecksum: number
    declare players: HydratedTexasPacificPlayerState[]
    declare turnManager: HydratedTurnManager
    declare machineState: MachineState
    declare result?: GameResult
    declare winningPlayerIds: string[]
    declare railroads: RailroadState[]
    declare decisions: DecisionMarkers
    declare ranchesOnMap: string[]
    declare firstBidderId: string
    declare shareAuction?: ShareAuction
    declare trackDecision?: TrackDecision
    declare rounds: HydratedRoundManager

    constructor(data: TexasPacificGameState) {
        super(data, TexasPacificGameStateValidator)
        this.players = data.players.map((player) => new HydratedTexasPacificPlayerState(player))
        this.rounds = new HydratedRoundManager(data.rounds)
    }

    // The seats in turn order, as the turn manager holds it.
    get seatOrder(): string[] {
        return this.turnManager.turnOrder
    }

    railroad(id: RailroadId): RailroadState {
        return findRailroad(this, id)
    }

    isOpen(id: RailroadId): boolean {
        return isOpen(this, id)
    }

    // The round on the round track: one more than the General Dividends paid.
    round(): number {
        return roundsPlayed(this.rounds) + 1
    }

    bidding(): PassableBidding {
        const auction = this.shareAuction
        assertExists(auction, 'No share auction in progress')
        return new PassableBidding(auction.bidding)
    }

    turnPlayerId(): string {
        const turn = this.turnManager.currentTurn()
        assertExists(turn, 'No turn is in progress')
        return turn.playerId
    }

    isTurnPlayer(playerId: string): boolean {
        return (
            this.machineState === MachineState.ChoosingDecision &&
            this.turnManager.currentTurn()?.playerId === playerId
        )
    }

    isBuildingTrack(playerId: string): boolean {
        return (
            this.machineState === MachineState.BuildingTrack &&
            this.turnManager.currentTurn()?.playerId === playerId
        )
    }
}
