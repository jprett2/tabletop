import type * as Type from 'typebox'
import { AuctionCommon } from '../actions/auctionCommon.js'
import { CharterRailroad } from '../actions/charterRailroad.js'
import { ChooseColour } from '../actions/chooseColour.js'
import { ChooseHome } from '../actions/chooseHome.js'
import { DropOut } from '../actions/dropOut.js'
import { FinishBuild } from '../actions/finishBuild.js'
import { Pass } from '../actions/pass.js'
import { PlaceBid } from '../actions/placeBid.js'
import { PlaceCube } from '../actions/placeCube.js'
import { PresidentialExpansion } from '../actions/presidentialExpansion.js'
import { ActionType } from './actions.js'

// The serialized schema of every action a player submits, from which the backend builds one
// validated endpoint each. The game's own actions are taken in a cascade and never submitted.
export const GulfMobileOhioApiActions: Record<string, Type.TSchema> = {
    [ActionType.CharterRailroad]: CharterRailroad,
    [ActionType.AuctionCommon]: AuctionCommon,
    [ActionType.PresidentialExpansion]: PresidentialExpansion,
    [ActionType.Pass]: Pass,
    [ActionType.PlaceBid]: PlaceBid,
    [ActionType.DropOut]: DropOut,
    [ActionType.ChooseColour]: ChooseColour,
    [ActionType.ChooseHome]: ChooseHome,
    [ActionType.PlaceCube]: PlaceCube,
    [ActionType.FinishBuild]: FinishBuild
}
