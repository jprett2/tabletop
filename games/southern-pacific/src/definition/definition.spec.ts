import { describe, expect, it } from 'vitest'
import { TerminalStateHandler } from '@tabletop/common'
import { ActionType } from './actions.js'
import { SpApiActions } from './apiActions.js'
import { Definition } from './definition.js'
import { SpInfo } from './info.js'
import { SpProgression } from './progression.js'
import { SpRuntime } from './runtime.js'
import { SpScoring } from './scoring.js'
import { MachineState } from './states.js'

describe('the Southern Pacific definition', () => {
    it('joins the catalogue information to the runtime', () => {
        expect(Definition.info).toBe(SpInfo)
        expect(Definition.runtime).toBe(SpRuntime)
    })

    it('gives every machine state a handler of its own', () => {
        expect(Object.keys(SpRuntime.stateHandlers).toSorted()).toEqual(
            Object.values(MachineState).toSorted()
        )
        for (const handler of Object.values(SpRuntime.stateHandlers)) {
            expect(handler).not.toBeInstanceOf(TerminalStateHandler)
        }
    })

    it('registers an API schema for every action type', () => {
        expect(Object.keys(SpApiActions).toSorted()).toEqual(Object.values(ActionType).toSorted())
    })

    it('scores by cash, reports progression and declares no other runtime part', () => {
        expect(SpRuntime.scoring).toBeInstanceOf(SpScoring)
        expect(SpRuntime.progression).toBeInstanceOf(SpProgression)
        expect(Object.keys(SpRuntime).toSorted()).toEqual([
            'apiActions',
            'canonicalStateValidator',
            'hydrator',
            'initializer',
            'playerColors',
            'progression',
            'randomnessVersion',
            'scoring',
            'stateHandlers',
            'stateLogger'
        ])
    })
})
