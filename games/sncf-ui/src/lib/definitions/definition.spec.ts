import { describe, expect, it } from 'vitest'
import { SncfInfo } from '@tabletop/sncf'
import { UiDefinition } from './definition.js'

describe('UiDefinition', () => {
    it('carries the logic package metadata', () => {
        expect(UiDefinition.info.id).toBe(SncfInfo.id)
        expect(UiDefinition.info.metadata).toEqual(SncfInfo.metadata)
    })

    it('has a plain drawn tile for the catalogue', () => {
        expect(UiDefinition.info.thumbnailUrl).toBeTruthy()
    })
})
