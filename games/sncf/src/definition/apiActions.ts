import type * as Type from 'typebox'
import { BuildTrack } from '../actions/buildTrack.js'
import { ChooseBuild } from '../actions/chooseBuild.js'
import { EndBuild } from '../actions/endBuild.js'
import { ActionType } from './actions.js'

// The serialized schema of every user action, from which the backend builds one validated endpoint
// each.
export const SncfApiActions = {
    [ActionType.ChooseBuild]: ChooseBuild,
    [ActionType.BuildTrack]: BuildTrack,
    [ActionType.EndBuild]: EndBuild
} satisfies Partial<Record<ActionType, Type.TSchema>>
