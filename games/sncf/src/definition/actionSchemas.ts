import type * as Type from 'typebox'
import { EndGame } from '../actions/endGame.js'
import { FinishBuild } from '../actions/finishBuild.js'
import { ActionType } from './actions.js'
import { SncfApiActions } from './apiActions.js'

// Every action, user and system, for the action projector. Every action is public: each build, sale
// and purchase is seen at the table, and the end's scores come with every seat's holdings revealed
// (rules-interpretations: What is hidden).
export const SncfActionSchemas = {
    ...SncfApiActions,
    [ActionType.FinishBuild]: FinishBuild,
    [ActionType.EndGame]: EndGame
} satisfies Record<ActionType, Type.TSchema>
