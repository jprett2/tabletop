import { assert, type GameAction } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { ActionSpace } from '../data/actionSpaces.js'
import type { CardId } from '../data/cards.js'
import type { HexId } from '../data/hexes.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import type {
    IberianRailwaysGameState,
    HydratedIberianRailwaysGameState
} from '../model/gameState.js'
import { BK, cubesInFirstHexes } from '../testing/iberianHexes.js'
import { trackOf } from '../testing/fixtureMap.js'
import { runAction, stateWithPlayers, type PlayerChanges } from '../testing/fixtures.js'
import { HydratedBuildTrack, isBuildTrack, type BuildTrackMetadata } from './buildTrack.js'

const { Start, Expand, Merge } = ActionSpace

// Lisbon, the plain hex south-east of it and Évora: a three-cube Start through no terrain.
const LISBON_TO_EVORA: HexId[] = [BK.lisbon, BK.plainLisbonEvora, BK.evora]

// Dana's turn, after choosing the action: $0, no loans, build limit 3, unless the spec says
// otherwise.
function building(
    action: ActionSpace,
    changes: Partial<IberianRailwaysGameState> = {},
    players: PlayerChanges = {}
): HydratedIberianRailwaysGameState {
    return stateWithPlayers(
        { ...players, dana: { lastAction: action, ...players.dana } },
        { machineState: MachineState.Building, ...changes }
    )
}

// The state once the build itself has run, before the income step.
function build(state: HydratedIberianRailwaysGameState, hexes: HexId[]) {
    const run = runAction(state, { type: ActionType.BuildTrack, playerId: 'dana', hexes })
    return { after: run.afterAction, processed: run.processed }
}

function metadataOf(action: GameAction | undefined): BuildTrackMetadata {
    assert(isBuildTrack(action) && action.metadata, 'The first action is a build with metadata')
    return action.metadata
}

describe('building track (rules-interpretations.md, Building a set)', () => {
    it('places the staged cubes in order, pays with the fewest loans and adds the income at once', () => {
        const state = building(Start, { track: trackOf([BK.lisbon, 'rhys']) })
        const { after, processed } = build(state, LISBON_TO_EVORA)
        expect(after.track.slice(1)).toEqual([
            { hexId: BK.lisbon, playerId: 'dana', order: 2 },
            { hexId: BK.plainLisbonEvora, playerId: 'dana', order: 3 },
            { hexId: BK.evora, playerId: 'dana', order: 4 }
        ])
        expect(after.getPlayerState('dana')).toMatchObject({ cash: 2, loans: 3, income: 6 })
        expect(after.builtThisTurn).toBe(true)
        expect(metadataOf(processed[0])).toEqual({
            round: 1,
            action: Start,
            price: 13,
            loansTaken: 3,
            income: {
                hexes: [
                    { hexId: BK.lisbon, amount: 4 },
                    { hexId: BK.evora, amount: 2 }
                ],
                mergeBonus: 0,
                cards: []
            },
            incomeGained: 6,
            incomeMarkersTaken: 0,
            cardsVoided: []
        })
    })

    it('prices a four-cube Start from Lisbon through Évora at $18 (actions, Start a railway)', () => {
        const state = building(Start, { buildLimit: 4 })
        const { after, processed } = build(state, [...LISBON_TO_EVORA, BK.plainEastOfEvora])
        expect(metadataOf(processed[0])).toMatchObject({ price: 18, loansTaken: 4 })
        expect(after.getPlayerState('dana')).toMatchObject({ cash: 2, loans: 4, income: 7 })
    })

    it('pays $8 for a Start from an outer Madrid hex into Toledo, the first there (income)', () => {
        const state = building(Start)
        const { after } = build(state, [BK.outerMadridBesideToledo, BK.toledo])
        expect(after.getPlayerState('dana')).toMatchObject({ income: 8, cash: 3, loans: 2 })
    })

    it('pays $7 for a second railway from Madrid into Toledo: $6 and the second $1 (income)', () => {
        const state = building(Start, {
            track: trackOf([BK.outerMadridBesideToledo, 'rhys'], [BK.toledo, 'rhys'])
        })
        const { after, processed } = build(state, [
            BK.outerMadridSouthEast,
            BK.plainBesideToledo,
            BK.toledo
        ])
        expect(after.getPlayerState('dana').income).toBe(7)
        expect(metadataOf(processed[0]).income.hexes).toEqual([
            { hexId: BK.outerMadridSouthEast, amount: 6 },
            { hexId: BK.toledo, amount: 1 }
        ])
    })

    it('pays $7 for a Start joining Lisbon to the town beside it (income)', () => {
        const { after } = build(building(Start), [BK.lisbon, BK.leiria])
        expect(after.getPlayerState('dana')).toMatchObject({ income: 7, cash: 3, loans: 2 })
    })

    it('pays the second figure behind a removed player’s cube, which stays on the board (rules-interpretations.md, Removal)', () => {
        const state = building(Start, { track: trackOf([BK.lisbon, 'rhys']), out: ['rhys'] })
        const { processed } = build(state, LISBON_TO_EVORA)
        expect(metadataOf(processed[0]).income.hexes[0]).toEqual({ hexId: BK.lisbon, amount: 4 })
    })

    it('pays from cash before taking a loan', () => {
        const state = building(Start, {}, { dana: { cash: 20 } })
        const { after } = build(state, LISBON_TO_EVORA)
        expect(after.getPlayerState('dana')).toMatchObject({ cash: 8, loans: 0 })
    })

    it('adds the merge bonus once to a Merge', () => {
        const state = building(Merge, {
            track: trackOf([BK.lisbon, 'dana'], [BK.evora, 'dana'])
        })
        const { after, processed } = build(state, [BK.plainLisbonEvora])
        expect(after.getPlayerState('dana')).toMatchObject({ cash: 2, loans: 1, income: 1 })
        expect(metadataOf(processed[0]).income.mergeBonus).toBe(1)
    })

    it('takes an income marker from the supply when the build lifts income past $20', () => {
        const state = building(Start, {}, { dana: { income: 18 } })
        const { after, processed } = build(state, LISBON_TO_EVORA)
        expect(after.getPlayerState('dana')).toMatchObject({ income: 25, incomeMarkers: 2 })
        expect(after.supplyOf('dana')).toBe(25)
        expect(metadataOf(processed[0])).toMatchObject({ incomeGained: 7, incomeMarkersTaken: 1 })
    })
})

describe('Business Interests on a build (rules-interpretations.md, Business Interests)', () => {
    const lisbonCard: CardId = 'card.lisbon'

    it('turns a third player’s card face down when a second player fills its city', () => {
        const state = building(Start, {
            track: trackOf([BK.lisbon, 'rhys']),
            cards: { [lisbonCard]: { playerId: 'ann', faceUp: true } }
        })
        const { after, processed } = build(state, LISBON_TO_EVORA)
        expect(after.cards[lisbonCard]).toEqual({ playerId: 'ann', faceUp: false })
        expect(after.getPlayerState('ann').income).toBe(0)
        expect(after.getPlayerState('dana')).toMatchObject({ income: 6, loans: 3, cash: 2 })
        expect(metadataOf(processed[0])).toMatchObject({ price: 13, cardsVoided: [lisbonCard] })
    })

    it('leaves a card face up while its city still has room for its holder', () => {
        const state = building(Start, {
            cards: { [lisbonCard]: { playerId: 'ann', faceUp: true } }
        })
        const { after } = build(state, LISBON_TO_EVORA)
        expect(after.cards[lisbonCard]).toEqual({ playerId: 'ann', faceUp: true })
    })

    it('leaves an insolvent holder’s card face up while its city has room', () => {
        const state = building(
            Start,
            { cards: { [lisbonCard]: { playerId: 'ann', faceUp: true } } },
            { ann: { loans: 16 } }
        )
        const { after } = build(state, LISBON_TO_EVORA)
        expect(after.cards[lisbonCard]).toEqual({ playerId: 'ann', faceUp: true })
    })

    it('pays the builder’s own face-up card on entering its city and turns it face down', () => {
        const state = building(Start, {
            cards: { [lisbonCard]: { playerId: 'dana', faceUp: true } }
        })
        const { after, processed } = build(state, LISBON_TO_EVORA)
        expect(after.cards[lisbonCard]).toEqual({ playerId: 'dana', faceUp: false })
        expect(after.getPlayerState('dana').income).toBe(12)
        expect(metadataOf(processed[0]).income.cards).toEqual([{ cardId: lisbonCard, amount: 5 }])
    })
})

describe('refused builds (rules-interpretations.md, Building)', () => {
    it.each<[string, ActionSpace, Partial<IberianRailwaysGameState>, PlayerChanges, HexId[]]>([
        ['not-connected', Start, {}, {}, [BK.lisbon, BK.evora]],
        ['no-new-urban', Start, {}, {}, [BK.lisbon, BK.plainLisbonEvora]],
        ['madrid-inner', Start, {}, {}, [BK.innerMadrid]],
        ['over-build-limit', Start, {}, {}, [...LISBON_TO_EVORA, BK.plainEastOfEvora]],
        [
            'hex-at-capacity',
            Expand,
            { track: trackOf([BK.lisbon, 'dana'], [BK.evora, 'rhys'], [BK.evora, 'ann']) },
            {},
            [BK.plainLisbonEvora, BK.evora]
        ],
        ['over-loan-limit', Start, {}, { dana: { loans: 14 } }, LISBON_TO_EVORA],
        ['insolvent', Start, {}, { dana: { loans: 16 } }, LISBON_TO_EVORA],
        ['no-cubes', Start, {}, {}, []],
        ['empty-supply', Start, { track: cubesInFirstHexes('dana', 29) }, {}, LISBON_TO_EVORA],
        ['unknown-hex', Start, {}, {}, ['hex.99-99']],
        ['player-in-hex', Start, { track: trackOf([BK.lisbon, 'dana']) }, {}, LISBON_TO_EVORA],
        [
            'madrid-taken',
            Start,
            { track: trackOf([BK.outerMadridNorthWest, 'dana']) },
            {},
            [BK.outerMadridSouthEast, BK.plainBesideToledo, BK.toledo]
        ],
        [
            'joins-other-railway',
            Start,
            { track: trackOf([BK.riverBetweenLisbonEvora, 'dana']) },
            {},
            LISBON_TO_EVORA
        ],
        ['no-join', Merge, { track: trackOf([BK.lisbon, 'dana']) }, {}, [BK.plainLisbonEvora]]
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
        expect(() => build(state, LISBON_TO_EVORA)).toThrow(/not valid in state ChoosingAction/)
    })
})
