import { describe, expect, it } from 'vitest'
import { TexasPacificInfo } from '@tabletop/texas-pacific'
import { UiDefinition } from './definition.js'

describe('UiDefinition', () => {
    it('carries the logic package metadata', () => {
        expect(UiDefinition.info.id).toBe(TexasPacificInfo.id)
        expect(UiDefinition.info.metadata).toEqual(TexasPacificInfo.metadata)
    })

    it('has a plain drawn tile for the catalogue', () => {
        expect(UiDefinition.info.thumbnailUrl).toBeTruthy()
    })
})
