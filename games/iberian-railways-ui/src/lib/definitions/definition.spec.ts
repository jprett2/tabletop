import { describe, expect, it } from 'vitest'
import { IberianRailwaysInfo } from '@tabletop/iberian-railways'
import { UiDefinition } from './definition.js'

describe('UiDefinition', () => {
    it('carries the logic package metadata', () => {
        expect(UiDefinition.info.id).toBe(IberianRailwaysInfo.id)
        expect(UiDefinition.info.metadata).toEqual(IberianRailwaysInfo.metadata)
    })

    it('has a thumbnail for the catalogue', () => {
        expect(UiDefinition.info.thumbnailUrl).toBeTruthy()
    })
})
