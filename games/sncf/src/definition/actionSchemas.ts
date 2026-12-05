import type * as Type from 'typebox'
import { FinishBuild } from '../actions/finishBuild.js'
import { ActionType } from './actions.js'
import { SncfApiActions } from './apiActions.js'

// Every action, user and system, for the action projector. Every action is public: each build, sale
// and purchase is seen at the table (rules-interpretations: What is hidden).
export const SncfActionSchemas = {
    ...SncfApiActions,
    [ActionType.FinishBuild]: FinishBuild
} satisfies Record<ActionType, Type.TSchema>
