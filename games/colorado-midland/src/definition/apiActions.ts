import type * as Type from 'typebox'
import { Build } from '../actions/build.js'
import { BuildTrack } from '../actions/buildTrack.js'
import { ChooseFirstRailroad } from '../actions/chooseFirstRailroad.js'
import { PlaceClaim } from '../actions/placeClaim.js'
import { ActionType } from './actions.js'

// The serialized schema of every action, from which the backend builds one validated endpoint each.
export const ColoradoMidlandApiActions: Record<string, Type.TSchema> = {
    [ActionType.ChooseFirstRailroad]: ChooseFirstRailroad,
    [ActionType.PlaceClaim]: PlaceClaim,
    [ActionType.Build]: Build,
    [ActionType.BuildTrack]: BuildTrack
}
