import { describe, expect, it } from 'vitest'
import { openedTable } from '../testing/table.js'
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
})
