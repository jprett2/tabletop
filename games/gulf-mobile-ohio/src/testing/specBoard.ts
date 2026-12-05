import { afterAll, beforeAll } from 'vitest'
import { boardMap } from '../data/boardMaps.js'
import { playMapsOn } from '../model/boards.js'
import { fixtureBoardFor } from './fixtures.js'

// For specs only: the spec file plays the Southern US on the test fixture's board, and puts every
// map back on its own board once its specs are done. Nothing changes the board on import.
export function useFixtureBoard(): void {
    beforeAll(() => playMapsOn(fixtureBoardFor))
    afterAll(() => playMapsOn(boardMap))
}
