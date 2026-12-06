import { createAction } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { IberianRailwaysApiActions } from './apiActions.js'

describe('the actions a player sends', () => {
    it.each(Object.entries(IberianRailwaysApiActions))(
        'can make a %s from its schema, as the client does before filling it in',
        (_type, schema) => {
            expect(() => createAction(schema)).not.toThrow()
        }
    )
})
