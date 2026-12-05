import { describe, expect, it } from 'vitest'
import { SncfInfo } from '@tabletop/sncf'
import { UiDefinition } from './definition.js'

describe('UiDefinition', () => {
    it('carries the logic package metadata', () => {
        expect(UiDefinition.info.id).toBe(SncfInfo.id)
        expect(UiDefinition.info.metadata).toEqual(SncfInfo.metadata)
    })

    it('lists the title with its WebP cover', () => {
        expect(UiDefinition.info.thumbnailUrl).toMatch(/cover.*\.webp$/)
    })
})
