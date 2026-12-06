import { describe, expect, it } from 'vitest'
import { ActionSource, Visibility } from '@tabletop/common'
import { RailroadId } from '../components/railroads.js'
import { engine, openedTable } from '../testing/table.js'
import { ActionType } from './actions.js'
import { Definition } from './definition.js'
import { TexasPacificInfo } from './info.js'
import { TexasPacificRuntime } from './runtime.js'
import { TexasPacificStateHandlers } from './stateHandlers.js'
import { MachineState } from './states.js'

describe('the title', () => {
    it('is defined from its own info and runtime', () => {
        expect(Definition.info).toBe(TexasPacificInfo)
        expect(Definition.runtime).toBe(TexasPacificRuntime)
    })

    it('takes assigned seats', () => {
        expect(TexasPacificRuntime.initializer.supportsStartingPositions).toBe(true)
    })

    it('has a handler for every machine state', () => {
        expect(Object.keys(TexasPacificStateHandlers).sort()).toEqual(
            Object.values(MachineState).sort()
        )
    })

    it('scores and reports progress, as a game with scores', () => {
        expect(TexasPacificInfo.metadata.hasScores).toBe(true)
        expect(TexasPacificRuntime.scoring).toBeDefined()
        expect(TexasPacificRuntime.progression).toBeDefined()
    })

    it('explores from a copy of the state, nothing being hidden', () => {
        const state = openedTable().state
        const explored = TexasPacificRuntime.exploration.createFromCanonicalState(state)
        expect(explored).toEqual(state)
        expect(explored).not.toBe(state)
    })

    it('shows every player’s cash, certificates and Ranch markers to every viewer (rulings: everything is public)', () => {
        const table = openedTable()
        const action = {
            id: 'stock',
            gameId: table.state.gameId,
            source: ActionSource.User,
            playerId: table.active,
            type: ActionType.ChooseStock,
            railroadId: RailroadId.MP,
            amount: 4
        }
        const result = engine.executeCanonicalAction({
            game: table.game,
            state: table.state,
            action
        })
        expect(TexasPacificRuntime).not.toHaveProperty('visibility')
        const viewers: Visibility.Perspective[] = [
            { kind: 'spectator' },
            ...table.state.players.map((player): Visibility.Perspective => ({
                kind: 'player',
                playerId: player.playerId
            }))
        ]
        for (const perspective of viewers) {
            const seen = Visibility.projectActionResult({ result, perspective })
            expect(seen.updatedState.players).toEqual(result.updatedState.players)
            expect(seen.updatedState.railroads).toEqual(result.updatedState.railroads)
            expect(seen.updatedState.ranchesOnMap).toEqual(result.updatedState.ranchesOnMap)
            expect(seen.processedActions).toEqual(result.processedActions)
        }
    })
})
