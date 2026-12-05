import { describe, expect, it } from 'vitest'
import { boardMap } from '../data/boardMaps.js'
import { playedBoard } from '../model/boards.js'
import * as testing from './index.js'

describe('the testing entry (rules-interpretations: The board in specs)', () => {
    it('leaves every map on its own board when imported, until a spec or the harness sets one', () => {
        expect(playedBoard('south')).toBe(boardMap('south'))
        expect(playedBoard('france')).toBe(boardMap('france'))
    })

    it('offers the large test board, so a harness can play the Southern US on it', () => {
        testing.playMapsOn(testing.largeFixtureBoardFor)
        expect(playedBoard('south')).toBe(testing.LARGE_FIXTURE_BOARD)
        expect(playedBoard('germany')).toBe(boardMap('germany'))
        testing.playMapsOn(boardMap)
        expect(playedBoard('south')).toBe(boardMap('south'))
    })
})
