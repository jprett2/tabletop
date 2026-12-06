import { TitleTag } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { IberianRailwaysGameStateValidator } from '../model/gameState.js'
import { ActionType } from './actions.js'
import { IberianRailwaysColors } from './colors.js'
import { Definition } from './definition.js'
import { IberianRailwaysGameExploration } from './exploration.js'
import { IberianRailwaysHydrator } from './hydrator.js'
import { IberianRailwaysInfo } from './info.js'
import { IberianRailwaysGameInitializer } from './initializer.js'
import { IberianRailwaysProgression } from './progression.js'
import { IberianRailwaysRuntime } from './runtime.js'
import { IberianRailwaysScoring } from './scoring.js'
import { IberianRailwaysStateHandlers } from './stateHandlers.js'
import { MachineState } from './states.js'
import { GAME_VERSION } from './version.js'

describe('the game definition', () => {
    it('pairs the info with the runtime', () => {
        expect(Definition.info).toBe(IberianRailwaysInfo)
        expect(Definition.runtime).toBe(IberianRailwaysRuntime)
    })

    it('names the title, its designer and its publishers, for three to five players', () => {
        const { metadata } = IberianRailwaysInfo
        expect(IberianRailwaysInfo.id).toBe('iberian-railways')
        expect(metadata.name).toBe('Iberian Railways')
        expect(metadata.designer).toBe('John Bohrer')
        expect(metadata.year).toBe('2017')
        expect(metadata.bggId).toBe(228371)
        expect(metadata.hasScores).toBe(true)
        expect(metadata.description).toContain('Winsome Games in 2017')
        expect(metadata.description).toContain('Rio Grande Games in 2020')
        expect(metadata.minPlayers).toBe(3)
        expect(metadata.maxPlayers).toBe(5)
        expect(metadata.defaultPlayerCount).toBe(4)
        expect(metadata.beta).toBe(true)
        expect(metadata.version).toBe(GAME_VERSION)
        expect(metadata.tags).toEqual([TitleTag.CubeRail, TitleTag.Winsome])
    })

    it('offers no configuration, as the game has one board', () => {
        expect(IberianRailwaysInfo.configurator).toBeUndefined()
    })

    it('registers the initializer, hydrator, colours, canonical validator, scoring and progress', () => {
        expect(IberianRailwaysRuntime.initializer).toBeInstanceOf(IberianRailwaysGameInitializer)
        expect(IberianRailwaysRuntime.hydrator).toBeInstanceOf(IberianRailwaysHydrator)
        expect(IberianRailwaysRuntime.playerColors).toBe(IberianRailwaysColors)
        expect(IberianRailwaysRuntime.canonicalStateValidator).toBe(
            IberianRailwaysGameStateValidator
        )
        expect(IberianRailwaysRuntime.scoring).toBeInstanceOf(IberianRailwaysScoring)
        expect(IberianRailwaysRuntime.exploration).toBeInstanceOf(IberianRailwaysGameExploration)
        expect(IberianRailwaysRuntime.progression).toBeInstanceOf(IberianRailwaysProgression)
    })

    it('offers the player actions over the API, and no system action', () => {
        expect(Object.keys(IberianRailwaysRuntime.apiActions).toSorted()).toEqual(
            [
                ActionType.ChooseAction,
                ActionType.BuildTrack,
                ActionType.BuildNothing,
                ActionType.PurchaseInterest,
                ActionType.BuyNothing,
                ActionType.PayOffLoan,
                ActionType.KeepLoans
            ].toSorted()
        )
    })

    it('registers a handler of its own for every machine state', () => {
        const states = Object.values(MachineState)
        expect(IberianRailwaysRuntime.stateHandlers).toBe(IberianRailwaysStateHandlers)
        expect(Object.keys(IberianRailwaysStateHandlers).toSorted()).toEqual(states.toSorted())
        expect(new Set(states.map((state) => IberianRailwaysStateHandlers[state])).size).toBe(
            states.length
        )
    })

    it('declares a private master seed and assigned starting positions', () => {
        expect(IberianRailwaysRuntime.randomnessVersion).toBe(1)
        expect(IberianRailwaysRuntime.initializer.supportsStartingPositions).toBe(true)
    })

    it('registers no visibility, as nothing is hidden', () => {
        expect(IberianRailwaysRuntime).not.toHaveProperty('visibility')
    })
})
