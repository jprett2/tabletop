import { describe, expect, it } from 'vitest'
import { ColoradoMidlandInfo } from '@tabletop/colorado-midland'
import { UiDefinition } from './definition.js'

describe('UiDefinition', () => {
    it('carries the logic package metadata', () => {
        expect(UiDefinition.info.id).toBe(ColoradoMidlandInfo.id)
        expect(UiDefinition.info.metadata).toEqual(ColoradoMidlandInfo.metadata)
    })

    it('has a plain drawn tile for the catalogue', () => {
        expect(UiDefinition.info.thumbnailUrl).toBeTruthy()
    })
})
