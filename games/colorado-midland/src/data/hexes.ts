import * as Type from 'typebox'

// `hex.<a>-<b>`: doubled coordinates, read as (row, dcol) on a pointy map and (col, drow) on a flat
// one. The default lets `Value.Create` build an action schema that holds a hex.
export const HexId = Type.TemplateLiteral(
    [Type.Literal('hex.'), Type.Number(), Type.Literal('-'), Type.Number()],
    { default: 'hex.0-0' }
)
export type HexId = Type.Static<typeof HexId>
