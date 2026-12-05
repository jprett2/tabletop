import * as Type from 'typebox'

// The players who have already offered a share or passed in this Bull Market; the order means
// nothing, since offers go clockwise from the card holder.
export type BullMarket = Type.Static<typeof BullMarket>
export const BullMarket = Type.Object({
    actedPlayerIds: Type.Array(Type.String())
})
