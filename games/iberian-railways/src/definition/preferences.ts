import * as Type from 'typebox'
import type { TitlePreferenceDefinition } from '@tabletop/common'

// The board's ground: the drawn atlas of sea and coast, or the classic plain ground.
export const BoardLookPreference = Type.Union([Type.Literal('atlas'), Type.Literal('classic')])
export type BoardLookPreference = Type.Static<typeof BoardLookPreference>

export const BOARD_LOOKS: readonly BoardLookPreference[] = ['atlas', 'classic']

export const DEFAULT_BOARD_LOOK: BoardLookPreference = 'classic'

export const IberianRailwaysPreferences = Type.Object(
    { boardLook: BoardLookPreference },
    { additionalProperties: false }
)

export const IberianRailwaysPreferenceDefinition = {
    title: {
        schema: IberianRailwaysPreferences,
        defaults: { boardLook: DEFAULT_BOARD_LOOK },
        version: 1
    }
} satisfies TitlePreferenceDefinition<typeof IberianRailwaysPreferences>
