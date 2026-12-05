import type * as Type from 'typebox'
import { BuildTrack } from '../actions/buildTrack.js'
import { BuyShares } from '../actions/buyShares.js'
import { ChooseBuild } from '../actions/chooseBuild.js'
import { EndBuild } from '../actions/endBuild.js'
import { SellShare } from '../actions/sellShare.js'
import { StartRailroad } from '../actions/startRailroad.js'
import { ActionType } from './actions.js'

// The serialized schema of every user action, from which the backend builds one validated endpoint
// each.
export const SncfApiActions = {
    [ActionType.ChooseBuild]: ChooseBuild,
    [ActionType.BuildTrack]: BuildTrack,
    [ActionType.EndBuild]: EndBuild,
    [ActionType.SellShare]: SellShare,
    [ActionType.BuyShares]: BuyShares,
    [ActionType.StartRailroad]: StartRailroad
} satisfies Partial<Record<ActionType, Type.TSchema>>
