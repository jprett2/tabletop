import { reportGameProgress } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { ColoradoMidlandGameStateValidator } from '../model/gameState.js'
import { createGame, freshState } from '../testing/fixtures.js'
import { ColoradoMidlandApiActions } from './apiActions.js'
import { ColoradoMidlandColors } from './colors.js'
import { Definition } from './definition.js'
import { ColoradoMidlandGameExploration } from './exploration.js'
import { ColoradoMidlandHydrator } from './hydrator.js'
import { ColoradoMidlandInfo } from './info.js'
import { ColoradoMidlandGameInitializer } from './initializer.js'
import { ColoradoMidlandProgression } from './progression.js'
import { ColoradoMidlandRuntime } from './runtime.js'
import { ColoradoMidlandScoring } from './scoring.js'

describe('the game definition', () => {
    it('pairs the info with the runtime', () => {
        expect(Definition.info).toBe(ColoradoMidlandInfo)
        expect(Definition.runtime).toBe(ColoradoMidlandRuntime)
    })

    it('registers the initializer, hydrator, API actions, colours, validator, scoring, progression and exploration', () => {
        expect(ColoradoMidlandRuntime.initializer).toBeInstanceOf(ColoradoMidlandGameInitializer)
        expect(ColoradoMidlandRuntime.hydrator).toBeInstanceOf(ColoradoMidlandHydrator)
        expect(ColoradoMidlandRuntime.apiActions).toBe(ColoradoMidlandApiActions)
        expect(ColoradoMidlandRuntime.playerColors).toBe(ColoradoMidlandColors)
        expect(ColoradoMidlandRuntime.canonicalStateValidator).toBe(
            ColoradoMidlandGameStateValidator
        )
        expect(ColoradoMidlandRuntime.scoring).toBeInstanceOf(ColoradoMidlandScoring)
        expect(ColoradoMidlandRuntime.progression).toBeInstanceOf(ColoradoMidlandProgression)
        expect(ColoradoMidlandRuntime.exploration).toBeInstanceOf(ColoradoMidlandGameExploration)
    })

    it('reports progress on the game’s own board, whose hexes are not yet transcribed', () => {
        expect(reportGameProgress(ColoradoMidlandRuntime, freshState(3).dehydrate())).toEqual({
            fraction: 0,
            label: 'Round 1 · 0 of 60 VP'
        })
    })

    it('registers no visibility, as nothing a player sees is hidden', () => {
        expect(ColoradoMidlandRuntime).not.toHaveProperty('visibility')
    })

    it('starts an exploration from a copy of the state, canonical or projected', () => {
        const state = freshState(3).dehydrate()
        const exploration = new ColoradoMidlandGameExploration()
        const fromCanonical = exploration.createFromCanonicalState(state)
        expect(fromCanonical).toEqual(state)
        expect(fromCanonical).not.toBe(state)
        const fromProjected = exploration.createFromProjectedState({
            game: createGame(3),
            state,
            actions: [],
            perspective: { kind: 'player', playerId: 'dana' },
            random: () => 0
        })
        expect(fromProjected).toEqual(state)
        expect(fromProjected).not.toBe(state)
    })
})
