import { describe, expect, it } from 'vitest'
import { freshState } from '../testing/fixtures.js'
import { ColoradoMidlandScoring } from './scoring.js'

describe('final scores (end of game: most victory points wins)', () => {
    it('are each seat’s victory points, by player id', () => {
        const state = freshState(3)
        state.getPlayerState('dana').vp = 61
        state.getPlayerState('rhys').vp = 48
        state.getPlayerState('ann').vp = 61
        expect(new ColoradoMidlandScoring().finalScores(state)).toEqual({
            dana: 61,
            rhys: 48,
            ann: 61
        })
    })
})
