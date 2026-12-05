import { GameSession } from '@tabletop/frontend-components'
import {
    CUBE_COST,
    MachineState,
    PlaceCube,
    buildLimits,
    legalPlacements,
    railroadsIn,
    type BoardMap,
    type GulfMobileOhioGameState,
    type HexId,
    type HydratedGulfMobileOhioGameState,
    type RailroadId
} from '@tabletop/gulf-mobile-ohio'
import { boardGeometry, type BoardGeometry } from '$lib/utils/boardGeometry.js'
import { PickStep } from '$lib/utils/pickFocus.js'

// A build pick's tag: what a cube costs, the figure alone.
const CUBE_COST_TAG = `$${CUBE_COST}`

// A hex the player may choose on the map, with the tag its ring carries, if any.
export type BoardPick = { hexId: HexId; tag: string | undefined }

// A railroad in a hex, as the tag a hover or long press shows names it.
export type RailroadTagEntry = { railroadId: RailroadId; text: string }

export class GulfMobileOhioGameSession extends GameSession<
    GulfMobileOhioGameState,
    HydratedGulfMobileOhioGameState
> {
    // The board the game plays: its map's, drawn from its own data.
    board: BoardMap = $derived(this.gameState.board)
    geometry: BoardGeometry = $derived(boardGeometry(this.board))

    myPlayerId = $derived(this.myPlayer?.id)

    // Whose step it is decides which panel shows, and it stays up while a save is in flight. A
    // finished or called game has no step left, even in a hotseat game where every turn is yours.
    protected myStep = $derived(
        this.isMyTurn &&
            !this.isViewingHistory &&
            !this.gameState.result &&
            this.gameCall === undefined
    )

    // The platform drops an action applied while a save is in flight, so no control is offered
    // and no choice is staged until it lands.
    canAct = $derived(this.myStep && !this.busy)

    protected actingIn(...states: MachineState[]): boolean {
        return this.myStep && states.includes(this.gameState.machineState)
    }

    building = $derived(this.actingIn(MachineState.Building))

    // Where a cube may go now, each ring tagged with its cost; none while a save is in flight.
    private buildPicks: BoardPick[] = $derived.by(() => {
        const building = this.gameState.building
        if (!this.canAct || !this.building || !building) {
            return []
        }
        return legalPlacements(
            this.board,
            this.gameState,
            building.railroadId,
            buildLimits(this.gameState, building)
        ).map((hexId) => ({ hexId, tag: CUBE_COST_TAG }))
    })

    // The map step the acting player is in, kept through a save in flight.
    pickStep: PickStep | undefined = $derived(this.building ? PickStep.Build : undefined)

    // The hexes the player may choose on the map now.
    picks: BoardPick[] = $derived(this.buildPicks)

    async chooseHex(hexId: HexId) {
        if (!this.canAct) {
            return
        }
        if (this.buildPicks.some((pick) => pick.hexId === hexId)) {
            await this.applyAction(this.createPlayerAction(PlaceCube, { hexId }))
        }
    }

    // The railroads in a hex, by abbreviation, in the order they arrived.
    railroadTagOf(hexId: HexId): RailroadTagEntry[] {
        return railroadsIn(this.gameState.track, hexId).map((railroadId) => ({
            railroadId,
            text: this.board.railroad(railroadId).abbreviation
        }))
    }

    railroadName(railroadId: RailroadId): string {
        return this.board.railroad(railroadId).name
    }

    railroadAbbreviation(railroadId: RailroadId): string {
        return this.board.railroad(railroadId).abbreviation
    }
}
