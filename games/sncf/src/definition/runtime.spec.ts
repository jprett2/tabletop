import { describe, expect, it, vi } from 'vitest'
import { ActionType } from './actions.js'
import { SncfActionSchemas } from './actionSchemas.js'
import { SncfApiActions } from './apiActions.js'
import { SncfProgression } from './progression.js'
import { SncfRuntime } from './runtime.js'
import { SncfScoring } from './scoring.js'
import { MachineState } from './states.js'

vi.mock('../data/boardMaps.js', () => import('../testing/fixtureBoardMaps.js'))

describe('the runtime (The Turn, End of the Game)', () => {
    it('serves the seats’ actions to the API, and not the system’s own', () => {
        expect(Object.keys(SncfApiActions).sort()).toEqual(
            [
                ActionType.ChooseBuild,
                ActionType.BuildTrack,
                ActionType.EndBuild,
                ActionType.SellShare,
                ActionType.BuyShares,
                ActionType.StartRailroad
            ].sort()
        )
        expect(SncfRuntime.apiActions).toBe(SncfApiActions)
    })

    it('projects every action, the system’s too', () => {
        expect(Object.keys(SncfActionSchemas).sort()).toEqual(Object.values(ActionType).sort())
    })

    it('handles every machine state', () => {
        expect(Object.keys(SncfRuntime.stateHandlers).sort()).toEqual(
            Object.values(MachineState).sort()
        )
    })

    it('registers the scoring and the progress report', () => {
        expect(SncfRuntime.scoring).toBeInstanceOf(SncfScoring)
        expect(SncfRuntime.progression).toBeInstanceOf(SncfProgression)
    })
})
