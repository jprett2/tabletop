import * as Type from 'typebox'

export enum SaleParty {
    Buyer = 'Buyer',
    Seller = 'Seller'
}

// A link the operating railroad has offered to buy from the railroad that owns it, at the
// price last named, waiting on one side's President to answer.
export type TrackSale = Type.Static<typeof TrackSale>
export const TrackSale = Type.Object({
    linkId: Type.String(),
    price: Type.Number(),
    awaiting: Type.Enum(SaleParty)
})
