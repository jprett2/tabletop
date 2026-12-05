import { assert, type GameAction } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { ActionSpace } from '../data/actionSpaces.js'
import type { CardId } from '../data/cards.js'
import type { HexId } from '../data/hexes.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type {
    BalkanRailwaysGameState,
    HydratedBalkanRailwaysGameState
} from '../model/gameState.js'
import { BK, cubesInFirstHexes } from '../testing/balkanHexes.js'
import { trackOf } from '../testing/fixtureMap.js'
import { runAction, stateWithPlayers, type PlayerChanges } from '../testing/fixtures.js'
import { HydratedBuildTrack, isBuildTrack, type BuildTrackMetadata } from './buildTrack.js'

const { Start, Expand, Merge } = ActionSpace

// Dana's turn, after choosing the action: $0, no loans, build limit 3, unless the spec says
// otherwise.
function building(
    action: ActionSpace,
    changes: Partial<BalkanRailwaysGameState> = {},
    players: PlayerChanges = {}
): HydratedBalkanRailwaysGameState {
    return stateWithPlayers(
        { ...players, dana: { lastAction: action, ...players.dana } },
        { machineState: MachineState.Building, ...changes }
    )
}

// The state once the build itself has run, before the income step.
function build(state: HydratedBalkanRailwaysGameState, hexes: HexId[]) {
    const run = runAction(state, { type: ActionType.BuildTrack, playerId: 'dana', hexes })
    return { after: run.afterAction, processed: run.processed }
}

function metadataOf(action: GameAction | undefined): BuildTrackMetadata {
    assert(isBuildTrack(action) && action.metadata, 'The first action is a build with metadata')
    return action.metadata
}

describe('building track (rules-interpretations.md, Building a set)', () => {
    it('places the staged cubes in order, pays with the fewest loans and adds the income at once', () => {
        const state = building(Start, { track: trackOf([BK.trieste, 'rhys']) })
        const { after, processed } = build(state, [
            BK.ljubljana,
            BK.plainLjubljanaZagreb,
            BK.zagreb
        ])
        expect(after.track.slice(1)).toEqual([
            { hexId: BK.ljubljana, playerId: 'dana', order: 2 },
            { hexId: BK.plainLjubljanaZagreb, playerId: 'dana', order: 3 },
            { hexId: BK.zagreb, playerId: 'dana', order: 4 }
        ])
        expect(after.getPlayerState('dana')).toMatchObject({ cash: 3, loans: 3, income: 9 })
        expect(after.builtThisTurn).toBe(true)
        expect(metadataOf(processed[0])).toEqual({
            round: 1,
            action: Start,
            price: 12,
            loansTaken: 3,
            income: {
                hexes: [
                    { hexId: BK.ljubljana, amount: 4 },
                    { hexId: BK.zagreb, amount: 5 }
                ],
                mergeBonus: 0,
                cards: []
            },
            incomeGained: 9,
            incomeMarkersTaken: 0,
            cardsVoided: [],
            joinsOrientExpress: false
        })
    })

    it('pays from cash before taking a loan', () => {
        const state = building(Start, {}, { dana: { cash: 20 } })
        const { after } = build(state, [BK.ljubljana, BK.plainLjubljanaZagreb, BK.zagreb])
        expect(after.getPlayerState('dana')).toMatchObject({ cash: 8, loans: 0 })
    })

    it('adds the merge bonus once to a Merge', () => {
        const state = building(Merge, {
            track: trackOf([BK.ljubljana, 'dana'], [BK.zagreb, 'dana'])
        })
        const { after, processed } = build(state, [BK.plainLjubljanaZagreb])
        expect(after.getPlayerState('dana')).toMatchObject({ cash: 2, loans: 1, income: 1 })
        expect(metadataOf(processed[0]).income.mergeBonus).toBe(1)
    })

    it('takes an income marker from the supply when the build lifts income past $20', () => {
        const state = building(Start, {}, { dana: { income: 18 } })
        const { after, processed } = build(state, [
            BK.ljubljana,
            BK.plainLjubljanaZagreb,
            BK.zagreb
        ])
        expect(after.getPlayerState('dana')).toMatchObject({ income: 27, incomeMarkers: 2 })
        expect(after.supplyOf('dana')).toBe(25)
        expect(metadataOf(processed[0])).toMatchObject({ incomeGained: 9, incomeMarkersTaken: 1 })
    })

    it('places a lone Approach Start cube for $0 and marks the turn as one that built', () => {
        const state = building(Start)
        const { after, processed } = build(state, [BK.approach])
        expect(after.getPlayerState('dana')).toMatchObject({ cash: 0, loans: 0, income: 7 })
        expect(after.supplyOf('dana')).toBe(28)
        expect(after.builtThisTurn).toBe(true)
        expect(metadataOf(processed[0])).toMatchObject({ price: 0, loansTaken: 0 })
    })
})

describe('Business Interests on a build (rules-interpretations.md, Business Interests)', () => {
    const rijekaCard: CardId = 'card.rijeka'
    const ljubljanaCard: CardId = 'card.ljubljana'

    it('turns a third player’s card face down when a second player fills its city', () => {
        const state = building(Start, {
            track: trackOf([BK.rijeka, 'rhys']),
            cards: { [rijekaCard]: { playerId: 'ann', faceUp: true } }
        })
        const { after, processed } = build(state, [BK.rijeka, BK.selce])
        expect(after.cards[rijekaCard]).toEqual({ playerId: 'ann', faceUp: false })
        expect(after.getPlayerState('ann').income).toBe(0)
        expect(after.getPlayerState('dana')).toMatchObject({ income: 4, loans: 2, cash: 2 })
        expect(metadataOf(processed[0])).toMatchObject({ price: 8, cardsVoided: [rijekaCard] })
    })

    it('leaves a card face up while its city still has room for its holder', () => {
        const state = building(Start, {
            cards: { [rijekaCard]: { playerId: 'ann', faceUp: true } }
        })
        const { after } = build(state, [BK.rijeka, BK.selce])
        expect(after.cards[rijekaCard]).toEqual({ playerId: 'ann', faceUp: true })
    })

    it('pays the builder’s own face-up card on entering its city and turns it face down', () => {
        const state = building(Start, {
            cards: { [ljubljanaCard]: { playerId: 'dana', faceUp: true } }
        })
        const { after, processed } = build(state, [
            BK.ljubljana,
            BK.plainLjubljanaZagreb,
            BK.zagreb
        ])
        expect(after.cards[ljubljanaCard]).toEqual({ playerId: 'dana', faceUp: false })
        expect(after.getPlayerState('dana').income).toBe(13)
        expect(metadataOf(processed[0]).income.cards).toEqual([
            { cardId: ljubljanaCard, amount: 4 }
        ])
    })
})

describe('refused builds (rules-interpretations.md, Building)', () => {
    it.each<[string, ActionSpace, Partial<BalkanRailwaysGameState>, PlayerChanges, HexId[]]>([
        ['not-connected', Start, {}, {}, [BK.ljubljana, BK.zagreb]],
        ['no-new-urban', Start, {}, {}, [BK.ljubljana, BK.plainLjubljanaZagreb]],
        ['closed-hex', Start, {}, {}, [BK.istanbul]],
        [
            'over-build-limit',
            Start,
            {},
            {},
            [BK.trieste, BK.ljubljana, BK.plainLjubljanaZagreb, BK.zagreb]
        ],
        [
            'approach-only-by-start',
            Expand,
            { track: trackOf([BK.plainBesideApproach, 'dana']) },
            {},
            [BK.approach]
        ],
        [
            'hex-at-capacity',
            Expand,
            { track: trackOf([BK.rijeka, 'dana'], [BK.mountainBesideRijeka, 'rhys']) },
            {},
            [BK.mountainBesideRijeka, BK.ljubljana]
        ],
        [
            'over-loan-limit',
            Start,
            {},
            { dana: { loans: 14 } },
            [BK.ljubljana, BK.plainLjubljanaZagreb, BK.zagreb]
        ],
        ['insolvent', Start, {}, { dana: { loans: 16 } }, [BK.approach]],
        ['no-cubes', Start, {}, {}, []],
        ['empty-supply', Start, { track: cubesInFirstHexes('dana', 29) }, {}, [BK.approach]],
        ['unknown-hex', Start, {}, {}, ['hex.99-99']],
        [
            'player-in-hex',
            Start,
            { track: trackOf([BK.ljubljana, 'dana']) },
            {},
            [BK.ljubljana, BK.plainLjubljanaZagreb, BK.zagreb]
        ],
        [
            'approach-taken',
            Start,
            { track: trackOf([BK.approach, 'dana']) },
            {},
            [BK.otherApproach]
        ],
        [
            'joins-other-railway',
            Start,
            { track: trackOf([BK.trieste, 'dana']) },
            {},
            [BK.ljubljana, BK.plainLjubljanaZagreb, BK.zagreb]
        ],
        [
            'no-join',
            Merge,
            { track: trackOf([BK.ljubljana, 'dana']) },
            {},
            [BK.plainLjubljanaZagreb]
        ]
    ])('refuses a build failing the build test: %s', (reason, action, changes, players, hexes) => {
        const state = building(action, changes, players)
        expect(() => build(state, hexes)).toThrow(new RegExp(`: ${reason}$`))
    })

    it('offers an insolvent player only building nothing', () => {
        const state = building(Start, {}, { dana: { loans: 16 } })
        expect(HydratedBuildTrack.canBuild(state, 'dana')).toBe(false)
        const { after } = runAction(state, { type: ActionType.BuildNothing, playerId: 'dana' })
        expect(after.track).toEqual([])
        expect(after.builtThisTurn).toBe(false)
    })

    it('lets a player with no railway who chose Expand build nothing', () => {
        const state = building(Expand)
        const { after } = runAction(state, { type: ActionType.BuildNothing, playerId: 'dana' })
        expect(after.track).toEqual([])
        expect(after.getPlayerState('dana')).toMatchObject({ cash: 0, loans: 0 })
    })

    it('refuses a build outside the Building state', () => {
        const state = building(Start, { machineState: MachineState.ChoosingAction })
        expect(() => build(state, [BK.approach])).toThrow(/not valid in state ChoosingAction/)
    })
})
