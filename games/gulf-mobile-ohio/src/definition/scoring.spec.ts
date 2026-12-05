import { describe, expect, it } from 'vitest'
import { stateAt } from '../testing/fixtures.js'
import { GulfMobileOhioInfo } from './info.js'
import { GulfMobileOhioRuntime } from './runtime.js'
import { useFixtureBoard } from '../testing/specBoard.js'

useFixtureBoard()

describe('final scores (rules-interpretations: Most victory points wins; ties share the win)', () => {
    it('are each player’s victory points, by player id', () => {
        const state = stateAt({ playerCount: 3, vp: { dana: 12, rhys: 7, ann: 12 } })
        expect(GulfMobileOhioRuntime.scoring.finalScores(state)).toEqual({
            dana: 12,
            rhys: 7,
            ann: 12
        })
        expect(GulfMobileOhioInfo.metadata.hasScores).toBe(true)
    })
})
