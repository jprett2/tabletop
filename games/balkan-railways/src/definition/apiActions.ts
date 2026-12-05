import { BuildNothing } from '../actions/buildNothing.js'
import { BuildTrack } from '../actions/buildTrack.js'
import { ChooseAction } from '../actions/chooseAction.js'
import { ActionType } from './actions.js'

export const BalkanRailwaysApiActions = {
    [ActionType.ChooseAction]: ChooseAction,
    [ActionType.BuildTrack]: BuildTrack,
    [ActionType.BuildNothing]: BuildNothing
}
