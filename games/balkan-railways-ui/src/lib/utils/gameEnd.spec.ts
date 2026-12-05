import { describe, expect, it } from 'vitest'
import type { EndGameMetadata } from '@tabletop/balkan-railways'
import { awardFigure, awardLines, endRanking } from './gameEnd.js'

// Five seats: Imre went out first, Tovah later; Dana and Ann tie at the top.
const END: EndGameMetadata = {
    round: 10,
    awards: [
        {
            award: 'most-income',
            victoryPoints: 1,
            figure: 60,
            winners: [{ playerId: 'dana', times: 1 }]
        },
        {
            award: 'most-cash',
            victoryPoints: 2,
            figure: 120,
            winners: [{ playerId: 'ann', times: 1 }]
        },
        {
            award: 'longest-run',
            victoryPoints: 1,
            figure: 20,
            winners: [{ playerId: 'dana', times: 1 }]
        },
        {
            award: 'most-towns',
            victoryPoints: 1,
            figure: 6,
            winners: [{ playerId: 'rhys', times: 1 }]
        },
        {
            award: 'most-minor-cities',
            victoryPoints: 1,
            figure: 4,
            winners: [
                { playerId: 'dana', times: 1 },
                { playerId: 'ann', times: 1 }
            ]
        },
        { award: 'most-major-cities', victoryPoints: 1, winners: [] },
        {
            award: 'most-business-interests',
            victoryPoints: 1,
            figure: 3,
            winners: [{ playerId: 'ann', times: 1 }]
        }
    ],
    ranking: [
        { playerId: 'ann', victoryPoints: 4, rank: 1, out: false },
        { playerId: 'dana', victoryPoints: 4, rank: 1, out: false },
        { playerId: 'rhys', victoryPoints: 1, rank: 3, out: false },
        { playerId: 'tovah', victoryPoints: 0, rank: 4, out: true },
        { playerId: 'imre', victoryPoints: 0, rank: 5, out: true }
    ],
    winningPlayerIds: ['ann', 'dana']
}

describe('the end panel', () => {
    it('ranks the players as the engine ranked them, winners marked, the removed below with the later removal first', () => {
        expect(endRanking(END)).toEqual([
            { playerId: 'ann', rank: 1, victoryPoints: 4, winner: true, out: false },
            { playerId: 'dana', rank: 1, victoryPoints: 4, winner: true, out: false },
            { playerId: 'rhys', rank: 3, victoryPoints: 1, winner: false, out: false },
            { playerId: 'tovah', rank: 4, victoryPoints: 0, winner: false, out: true },
            { playerId: 'imre', rank: 5, victoryPoints: 0, winner: false, out: true }
        ])
    })

    it('keeps the engine’s order even where the points would sort otherwise', () => {
        const nobodyLeft: EndGameMetadata = {
            ...END,
            ranking: [
                { playerId: 'tovah', victoryPoints: 0, rank: 1, out: true },
                { playerId: 'imre', victoryPoints: 2, rank: 2, out: true }
            ],
            winningPlayerIds: ['tovah']
        }
        expect(endRanking(nobodyLeft).map((place) => [place.playerId, place.winner])).toEqual([
            ['tovah', true],
            ['imre', false]
        ])
    })

    it('lists the seven awards with name, points, winning figure and winners', () => {
        expect(awardLines(END)).toEqual([
            {
                award: 'most-income',
                label: 'Most income',
                points: '1 VP',
                figure: '$60',
                winners: [{ playerId: 'dana', times: 1 }]
            },
            {
                award: 'most-cash',
                label: 'Most cash',
                points: '2 VP',
                figure: '$120',
                winners: [{ playerId: 'ann', times: 1 }]
            },
            {
                award: 'longest-run',
                label: 'Longest run',
                points: '1 VP',
                figure: '20 hexes',
                winners: [{ playerId: 'dana', times: 1 }]
            },
            {
                award: 'most-towns',
                label: 'Most Towns',
                points: '1 VP',
                figure: '6',
                winners: [{ playerId: 'rhys', times: 1 }]
            },
            {
                award: 'most-minor-cities',
                label: 'Most Minor Cities',
                points: '1 VP',
                figure: '4',
                winners: [
                    { playerId: 'dana', times: 1 },
                    { playerId: 'ann', times: 1 }
                ]
            },
            {
                award: 'most-major-cities',
                label: 'Most Major Cities',
                points: '1 VP',
                figure: undefined,
                winners: []
            },
            {
                award: 'most-business-interests',
                label: 'Most Business Interests',
                points: '1 VP',
                figure: '3',
                winners: [{ playerId: 'ann', times: 1 }]
            }
        ])
    })

    it('shows most cash as the net figure alone, and a negative figure with a minus', () => {
        expect(
            awardFigure({ award: 'most-cash', victoryPoints: 2, figure: 119, winners: [] })
        ).toBe('$119')
        expect(awardFigure({ award: 'most-cash', victoryPoints: 2, figure: -4, winners: [] })).toBe(
            '−$4'
        )
    })
})
