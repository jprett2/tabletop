import * as Type from 'typebox'
import { RailroadId } from '../maps/types.js'

// The railroad operating now, and how many links it has built and bought this operation.
export type Operation = Type.Static<typeof Operation>
export const Operation = Type.Object({
    railroadId: Type.Enum(RailroadId),
    built: Type.Number(),
    bought: Type.Number()
})

// The operating steps a President may skip; Build/Buy ends with FinishTrack instead.
export enum OperationStep {
    OfferStock = 'OfferStock',
    PayDividends = 'PayDividends'
}
