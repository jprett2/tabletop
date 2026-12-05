import { describe, expect, it } from 'vitest'
import { BalkanRailwaysGameStateValidator } from '../model/gameState.js'
import { ActionType } from './actions.js'
import { BalkanRailwaysColors } from './colors.js'
import { Definition } from './definition.js'
import { BalkanRailwaysGameExploration } from './exploration.js'
import { BalkanRailwaysHydrator } from './hydrator.js'
import { BalkanRailwaysInfo } from './info.js'
import { BalkanRailwaysGameInitializer } from './initializer.js'
import { BalkanRailwaysProgression } from './progression.js'
import { BalkanRailwaysRuntime } from './runtime.js'
import { BalkanRailwaysScoring } from './scoring.js'
import { BalkanRailwaysStateHandlers } from './stateHandlers.js'
import { MachineState } from './states.js'
import { GAME_VERSION } from './version.js'

describe('the game definition', () => {
    it('pairs the info with the runtime', () => {
        expect(Definition.info).toBe(BalkanRailwaysInfo)
        expect(Definition.runtime).toBe(BalkanRailwaysRuntime)
    })

    it('names the title, its designer and its publishers, for three to five players', () => {
        const { metadata } = BalkanRailwaysInfo
        expect(BalkanRailwaysInfo.id).toBe('balkan-railways')
        expect(metadata.name).toBe('Balkan Railways')
        expect(metadata.designer).toBe('John Bohrer')
        expect(metadata.year).toBe('2021')
        expect(metadata.bggId).toBe(380891)
        expect(metadata.hasScores).toBe(true)
        expect(metadata.description).toContain('Winsome Games in 2021')
        expect(metadata.description).toContain('Rio Grande Games in 2023')
        expect(metadata.minPlayers).toBe(3)
        expect(metadata.maxPlayers).toBe(5)
        expect(metadata.defaultPlayerCount).toBe(4)
        expect(metadata.beta).toBe(true)
        expect(metadata.version).toBe(GAME_VERSION)
    })

    it('offers no configuration, as the game has one board', () => {
        expect(BalkanRailwaysInfo.configurator).toBeUndefined()
    })

    it('registers the initializer, hydrator, colours, canonical validator, scoring and progress', () => {
        expect(BalkanRailwaysRuntime.initializer).toBeInstanceOf(BalkanRailwaysGameInitializer)
        expect(BalkanRailwaysRuntime.hydrator).toBeInstanceOf(BalkanRailwaysHydrator)
        expect(BalkanRailwaysRuntime.playerColors).toBe(BalkanRailwaysColors)
        expect(BalkanRailwaysRuntime.canonicalStateValidator).toBe(BalkanRailwaysGameStateValidator)
        expect(BalkanRailwaysRuntime.scoring).toBeInstanceOf(BalkanRailwaysScoring)
        expect(BalkanRailwaysRuntime.exploration).toBeInstanceOf(BalkanRailwaysGameExploration)
        expect(BalkanRailwaysRuntime.progression).toBeInstanceOf(BalkanRailwaysProgression)
    })

    it('offers the player actions over the API, and no system action', () => {
        expect(Object.keys(BalkanRailwaysRuntime.apiActions).toSorted()).toEqual(
            [
                ActionType.ChooseAction,
                ActionType.BuildTrack,
                ActionType.BuildNothing,
                ActionType.PurchaseInterest,
                ActionType.BuyNothing,
                ActionType.ChooseOrientExpressRoute,
                ActionType.PayOffLoan,
                ActionType.KeepLoans
            ].toSorted()
        )
    })

    it('registers a handler of its own for every machine state', () => {
        const states = Object.values(MachineState)
        expect(BalkanRailwaysRuntime.stateHandlers).toBe(BalkanRailwaysStateHandlers)
        expect(Object.keys(BalkanRailwaysStateHandlers).toSorted()).toEqual(states.toSorted())
        expect(new Set(states.map((state) => BalkanRailwaysStateHandlers[state])).size).toBe(
            states.length
        )
    })

    it('declares a private master seed and assigned starting positions', () => {
        expect(BalkanRailwaysRuntime.randomnessVersion).toBe(1)
        expect(BalkanRailwaysRuntime.initializer.supportsStartingPositions).toBe(true)
    })

    it('registers no visibility, as nothing is hidden', () => {
        expect(BalkanRailwaysRuntime).not.toHaveProperty('visibility')
    })
})
