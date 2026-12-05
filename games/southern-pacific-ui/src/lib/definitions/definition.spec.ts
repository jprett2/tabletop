import { describe, expect, it } from 'vitest'
import { GameClientCapability } from '@tabletop/common'
import { SpInfo } from '@tabletop/southern-pacific'
import { UiDefinition } from './definition.js'

describe('UiDefinition', () => {
    it('carries the Southern Pacific catalogue information', () => {
        expect(UiDefinition.info.id).toBe(SpInfo.id)
        expect(UiDefinition.info.metadata).toEqual(SpInfo.metadata)
    })

    it('lets players concede or call a game, and a stalled game end', () => {
        expect(UiDefinition.info.clientCapabilities).toContain(GameClientCapability.CalledGames)
    })
})
