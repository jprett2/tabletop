import { PreferenceError, changePreferences, resolvePreferences } from '@tabletop/common'
import { Compile } from 'typebox/compile'
import { describe, expect, it } from 'vitest'
import { IberianRailwaysInfo } from './info.js'
import {
    BOARD_LOOKS,
    IberianRailwaysPreferenceDefinition,
    IberianRailwaysPreferences,
    DEFAULT_BOARD_LOOK
} from './preferences.js'

const UNSAVED = { version: 1, revision: 0, values: {} }
const preferences = Compile(IberianRailwaysPreferences)

describe('the board look preference', () => {
    it('is the board look alone, atlas or classic', () => {
        expect(BOARD_LOOKS).toEqual(['atlas', 'classic'])
        for (const boardLook of BOARD_LOOKS) {
            expect(preferences.Check({ boardLook })).toBe(true)
        }
        expect(preferences.Check({ boardLook: 'engraved' })).toBe(false)
        expect(preferences.Check({})).toBe(false)
        expect(preferences.Check({ boardLook: 'atlas', zoom: 2 })).toBe(false)
    })

    it('starts every account on the classic board, at schema version 1', () => {
        expect(DEFAULT_BOARD_LOOK).toBe('classic')
        expect(IberianRailwaysPreferenceDefinition.title).toMatchObject({
            defaults: { boardLook: 'classic' },
            version: 1
        })
        expect(resolvePreferences(IberianRailwaysPreferenceDefinition, { title: UNSAVED })).toEqual(
            {
                boardLook: 'classic'
            }
        )
    })

    it('keeps a saved look, and refuses a look it does not know', () => {
        const title = IberianRailwaysPreferenceDefinition.title
        for (const boardLook of BOARD_LOOKS) {
            const saved = changePreferences(title, UNSAVED, {
                scope: 'title',
                version: 1,
                set: { boardLook },
                unset: []
            })
            expect(
                resolvePreferences(IberianRailwaysPreferenceDefinition, { title: saved })
            ).toEqual({ boardLook })
        }
        expect(() =>
            changePreferences(title, UNSAVED, {
                scope: 'title',
                version: 1,
                set: { boardLook: 'engraved' },
                unset: []
            })
        ).toThrow(PreferenceError)
    })

    it('is the title’s published preference descriptor', () => {
        expect(IberianRailwaysInfo.preferences).toBe(IberianRailwaysPreferenceDefinition)
    })
})
