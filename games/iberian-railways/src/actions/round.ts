import * as Type from 'typebox'

// The round a user action was taken in, from the round manager, so the history numbers rounds
// from each action and never by counting the actions loaded.
export const RoundNumber = Type.Integer({ minimum: 1 })

export type RoundMetadata = Type.Static<typeof RoundMetadata>
export const RoundMetadata = Type.Object({ round: RoundNumber })
