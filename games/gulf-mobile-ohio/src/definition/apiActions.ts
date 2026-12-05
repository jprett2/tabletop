import type * as Type from 'typebox'
import { DropOut } from '../actions/dropOut.js'
import { PlaceBid } from '../actions/placeBid.js'
import { ActionType } from './actions.js'

// The serialized schema of every action a player submits, from which the backend builds one
// validated endpoint each. The game's own actions are taken in a cascade and never submitted.
export const GulfMobileOhioApiActions: Record<string, Type.TSchema> = {
    [ActionType.PlaceBid]: PlaceBid,
    [ActionType.DropOut]: DropOut
}
