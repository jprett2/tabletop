import { describe, expect, it } from 'vitest'
import { BalkanRailwaysInfo } from '@tabletop/balkan-railways'
import { UiDefinition } from './definition.js'

describe('UiDefinition', () => {
    it('carries the logic package metadata', () => {
        expect(UiDefinition.info.id).toBe(BalkanRailwaysInfo.id)
        expect(UiDefinition.info.metadata).toEqual(BalkanRailwaysInfo.metadata)
    })

    it('has a thumbnail for the catalogue', () => {
        expect(UiDefinition.info.thumbnailUrl).toBeTruthy()
    })
})
