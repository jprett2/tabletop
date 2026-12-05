import { describe, expect, it } from 'vitest'
import type { CardId } from '../data/cards.js'
import { RULE_TABLES } from '../data/ruleTables.js'
import type { HexId } from '../data/hexes.js'
import type { CardHolding, TrackCube } from '../model/gameState.js'
import { FIXTURE_MAP, FX } from '../testing/fixtureMap.js'
import {
    scoreGame,
    type AwardResult,
    type GameScore,
    type ScoredPlayer,
    type ScoringTable
} from './scoring.js'

const PLAYER_IDS = ['dana', 'rhys', 'ann']

type Setup = {
    players?: Readonly<Record<string, Partial<ScoredPlayer>>>
    railways?: Readonly<Record<string, readonly (readonly HexId[])[]>>
    cards?: Readonly<Record<string, readonly CardId[]>>
    faceDown?: readonly CardId[]
    out?: readonly string[]
}

// Three players in turn order Dana, Rhys, Ann, with no money, income, track or cards but what
// the setup gives them. Railways are lists of hexes, placed in the order listed.
function score(setup: Setup = {}): GameScore {
    const track: TrackCube[] = []
    for (const [playerId, railways] of Object.entries(setup.railways ?? {})) {
        for (const hexId of railways.flat()) {
            track.push({ hexId, playerId, order: track.length + 1 })
        }
    }
    const cards: Record<string, CardHolding> = {}
    for (const [playerId, cardIds] of Object.entries(setup.cards ?? {})) {
        for (const cardId of cardIds) {
            cards[cardId] = { playerId, faceUp: !setup.faceDown?.includes(cardId) }
        }
    }
    const table: ScoringTable = {
        players: PLAYER_IDS.map((playerId) => ({
            playerId,
            cash: 0,
            loans: 0,
            income: 0,
            ...setup.players?.[playerId]
        })),
        track,
        cards,
        out: setup.out ?? []
    }
    return scoreGame(FIXTURE_MAP, table)
}

function award(result: GameScore, id: AwardResult['award']): AwardResult {
    const found = result.awards.find((each) => each.award === id)
    if (!found) {
        throw new Error('No award ' + id)
    }
    return found
}

const LINE_OF_THREE = [FX.alba, FX.plainAlbaBrena, FX.brena]
const LINE_OF_TWO = [FX.elm, FX.hillsElm]

describe('the awards (rules-interpretations.md, Awards)', () => {
    it('scores the seven awards in the table’s order, each for its victory points', () => {
        expect(score().awards.map((each) => [each.award, each.victoryPoints])).toEqual(
            RULE_TABLES.awards.map((each) => [each.id, each.victoryPoints])
        )
    })

    it('gives 1 VP for the most income to every player tied for it', () => {
        const result = score({
            players: { dana: { income: 12 }, rhys: { income: 12 }, ann: { income: 5 } }
        })
        expect(award(result, 'most-income')).toEqual({
            award: 'most-income',
            victoryPoints: 1,
            figure: 12,
            winners: [
                { playerId: 'dana', times: 1 },
                { playerId: 'rhys', times: 1 }
            ]
        })
        expect(result.victoryPoints).toEqual({ dana: 1, rhys: 1, ann: 0 })
    })

    it('gives 2 VP for the most cash less $20 a loan', () => {
        const result = score({
            players: {
                dana: { cash: 30, loans: 1 },
                rhys: { cash: 15 },
                ann: { cash: 60, loans: 3 }
            }
        })
        expect(award(result, 'most-cash')).toMatchObject({
            figure: 15,
            winners: [{ playerId: 'rhys', times: 1 }]
        })
        expect(result.victoryPoints.rhys).toBe(2)
    })

    it('gives 2 VP to each player tied for the most cash', () => {
        const result = score({ players: { dana: { cash: 25 }, rhys: { cash: 45, loans: 1 } } })
        expect(award(result, 'most-cash').winners.map((winner) => winner.playerId)).toEqual([
            'dana',
            'rhys'
        ])
        expect(result.victoryPoints).toEqual({ dana: 2, rhys: 2, ann: 0 })
    })

    it('gives the cash award to nobody when no total is above zero', () => {
        const result = score({
            players: { dana: { cash: 10, loans: 1 }, rhys: { cash: 20, loans: 1 } }
        })
        expect(award(result, 'most-cash')).toEqual({
            award: 'most-cash',
            victoryPoints: 2,
            winners: []
        })
    })

    it('gives 1 VP for the longest run to the railway with the most cubes on one path', () => {
        const result = score({ railways: { dana: [LINE_OF_THREE], rhys: [LINE_OF_TWO] } })
        expect(award(result, 'longest-run')).toMatchObject({
            figure: 3,
            winners: [{ playerId: 'dana', times: 1 }]
        })
    })

    it('gives 1 VP for the most Towns on one railway', () => {
        const result = score({
            railways: { dana: [[FX.alba, FX.plainAlbaFara, FX.fara]], rhys: [[FX.elm]] }
        })
        expect(award(result, 'most-towns')).toMatchObject({
            figure: 2,
            winners: [{ playerId: 'dana', times: 1 }]
        })
    })

    it('gives 1 VP for the most Minor Cities on one railway', () => {
        const result = score({ railways: { dana: [[FX.alba]], rhys: [[FX.brena]] } })
        expect(award(result, 'most-minor-cities')).toMatchObject({
            figure: 1,
            winners: [{ playerId: 'rhys', times: 1 }]
        })
    })

    it('gives 1 VP for the most Major Cities on one railway, to each railway tied for it', () => {
        const result = score({ railways: { dana: [[FX.corvo]], ann: [[FX.corvo]] } })
        expect(award(result, 'most-major-cities')).toMatchObject({
            figure: 1,
            winners: [
                { playerId: 'dana', times: 1 },
                { playerId: 'ann', times: 1 }
            ]
        })
    })

    it('counts no Major Capital for the Major City award, so nobody scores it', () => {
        const result = score({ railways: { dana: [[FX.dravo]] } })
        expect(award(result, 'most-major-cities').winners).toEqual([])
    })

    it('gives 1 VP for the most Business Interests, counting cards face up and face down', () => {
        const result = score({
            cards: { dana: ['card.alba', 'card.brena'], rhys: ['card.corvo'] },
            faceDown: ['card.brena']
        })
        expect(award(result, 'most-business-interests')).toMatchObject({
            figure: 2,
            winners: [{ playerId: 'dana', times: 1 }]
        })
    })

    it('gives an award whose best figure is zero to nobody', () => {
        const result = score()
        expect(result.awards.every((each) => each.winners.length === 0)).toBe(true)
        expect(result.awards.every((each) => each.figure === undefined)).toBe(true)
        expect(result.victoryPoints).toEqual({ dana: 0, rhys: 0, ann: 0 })
    })

    it('scores a railway award once for each of a player’s tied railways', () => {
        const result = score({
            railways: {
                dana: [LINE_OF_THREE, [FX.plainSouth, FX.fara, FX.plainFaraDravo]],
                rhys: [[FX.corvo, FX.plainNorthEast]]
            }
        })
        expect(award(result, 'longest-run')).toMatchObject({
            figure: 3,
            winners: [{ playerId: 'dana', times: 2 }]
        })
        // Each of Dana's runs of three holds a Town, so she scores the Towns twice as well, and
        // her Minor City once.
        expect(award(result, 'most-towns').winners).toEqual([{ playerId: 'dana', times: 2 }])
        expect(result.victoryPoints.dana).toBe(2 + 2 + 1)
    })
})

describe('winning (rules-interpretations.md, Winning)', () => {
    it('ranks players by victory points, and the most wins', () => {
        const result = score({
            players: { dana: { income: 4 }, rhys: { cash: 9 }, ann: { income: 2 } }
        })
        expect(result.ranking).toEqual([
            { playerId: 'rhys', victoryPoints: 2, rank: 1, out: false },
            { playerId: 'dana', victoryPoints: 1, rank: 2, out: false },
            { playerId: 'ann', victoryPoints: 0, rank: 3, out: false }
        ])
        expect(result.winningPlayerIds).toEqual(['rhys'])
    })

    it('shares the win, and the rank, between players tied on victory points', () => {
        const result = score({ players: { dana: { income: 7 }, ann: { income: 7 } } })
        expect(result.ranking).toEqual([
            { playerId: 'dana', victoryPoints: 1, rank: 1, out: false },
            { playerId: 'ann', victoryPoints: 1, rank: 1, out: false },
            { playerId: 'rhys', victoryPoints: 0, rank: 3, out: false }
        ])
        expect(result.winningPlayerIds).toEqual(['dana', 'ann'])
    })
})

describe('removed players at scoring (rules-interpretations.md, Removed players at scoring)', () => {
    it('gives a removed player no VP and counts their figures and railways for no award', () => {
        const result = score({
            players: { rhys: { income: 30, cash: 50 }, dana: { income: 8 }, ann: { cash: 4 } },
            railways: { rhys: [[FX.alba, FX.plainAlbaBrena, FX.brena]], dana: [LINE_OF_TWO] },
            cards: { rhys: ['card.corvo'] },
            out: ['rhys']
        })
        expect(award(result, 'most-income').winners).toEqual([{ playerId: 'dana', times: 1 }])
        expect(award(result, 'most-cash').winners).toEqual([{ playerId: 'ann', times: 1 }])
        expect(award(result, 'longest-run')).toMatchObject({
            figure: 2,
            winners: [{ playerId: 'dana', times: 1 }]
        })
        expect(award(result, 'most-minor-cities').winners).toEqual([])
        expect(award(result, 'most-business-interests').winners).toEqual([])
        expect(result.victoryPoints.rhys).toBe(0)
    })

    it('ranks one removed player below every remaining player, even one with no VP', () => {
        const result = score({ players: { dana: { income: 3 } }, out: ['rhys'] })
        expect(result.ranking).toEqual([
            { playerId: 'dana', victoryPoints: 1, rank: 1, out: false },
            { playerId: 'ann', victoryPoints: 0, rank: 2, out: false },
            { playerId: 'rhys', victoryPoints: 0, rank: 3, out: true }
        ])
        expect(result.winningPlayerIds).toEqual(['dana'])
    })

    it('ranks two removed players below the rest, the later removal above the earlier', () => {
        const result = score({ players: { dana: { income: 3 } }, out: ['ann', 'rhys'] })
        expect(result.ranking).toEqual([
            { playerId: 'dana', victoryPoints: 1, rank: 1, out: false },
            { playerId: 'rhys', victoryPoints: 0, rank: 2, out: true },
            { playerId: 'ann', victoryPoints: 0, rank: 3, out: true }
        ])
    })

    it('gives the win to the last player removed when nobody is left in the game', () => {
        const result = score({ out: ['ann', 'dana', 'rhys'] })
        expect(result.ranking.map((place) => [place.playerId, place.rank])).toEqual([
            ['rhys', 1],
            ['dana', 2],
            ['ann', 3]
        ])
        expect(result.winningPlayerIds).toEqual(['rhys'])
    })
})
