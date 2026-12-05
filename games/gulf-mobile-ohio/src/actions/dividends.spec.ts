import { describe, expect, it } from 'vitest'
import type { CityId } from '../data/ids.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { dividendsDue } from '../rules/dividends.js'
import { FIXTURE_BOARD } from '../testing/fixtureMap.js'
import {
    afterAll,
    chartered,
    lastRun,
    metadataOf,
    runActions,
    stateAt,
    typesOf,
    undoRun,
    type StateRecipe
} from '../testing/fixtures.js'

const city = (cityId: CityId) => FIXTURE_BOARD.cityHexId(cityId)

// Rhys's turn. Dana holds South Carolina's Charter, its Common unsold, and New Orleans & Jackson's,
// whose Common Tovah holds; Ann holds Central's Charter, its Common unsold.
const HOLDINGS: StateRecipe = {
    turnPlayerId: 'rhys',
    railroads: {
        'south-sc': chartered('green'),
        'south-noj': chartered('yellow'),
        'south-cen': chartered('red')
    },
    shares: {
        'south-sc': { charterHolderId: 'dana', charterFlipped: false },
        'south-noj': { charterHolderId: 'dana', commonHolderId: 'tovah', charterFlipped: true },
        'south-cen': { charterHolderId: 'ann', charterFlipped: false }
    },
    track: {
        [city('south-charleston')]: ['south-sc'],
        [city('south-wilmington')]: ['south-sc'],
        [city('south-new-orleans')]: ['south-noj'],
        [city('south-mobile')]: ['south-noj'],
        [city('south-savannah')]: ['south-cen']
    }
}

// Rhys puts South Carolina's Common share up and takes it for $0, building nothing.
const SELL_SC_COMMON = [
    { type: ActionType.AuctionCommon, playerId: 'rhys', railroadId: 'south-sc' },
    { type: ActionType.PlaceBid, playerId: 'rhys', amount: 0 },
    { type: ActionType.DropOut, playerId: 'ann' },
    { type: ActionType.DropOut, playerId: 'tovah' },
    { type: ActionType.DropOut, playerId: 'dana' }
]

describe('the Common Share Sale marker (rules-interpretations: The Common Share Sale marker)', () => {
    it('moves on one space after a Common share’s build, paying nothing on 1', () => {
        const runs = runActions(stateAt(HOLDINGS), SELL_SC_COMMON)
        const last = lastRun(runs)
        expect(typesOf(last)).toEqual([
            ActionType.DropOut,
            ActionType.AwardShare,
            ActionType.FinishBuild
        ])
        expect(metadataOf(last.processed[2])).toMatchObject({ kind: 'common', saleMarker: 1 })
        const state = afterAll(runs)
        expect(state.saleMarker).toBe(1)
        expect(state.players.map((player) => player.cash)).toEqual([30, 30, 30, 30])
        expect(state.machineState).toBe(MachineState.ChoosingAction)
        expect(state.activePlayerIds).toEqual(['ann'])
    })

    it('pays dividends after every second Common share sale, then goes back to Start (rules-interpretations: Dividends)', () => {
        const runs = runActions(stateAt({ ...HOLDINGS, saleMarker: 1 }), SELL_SC_COMMON)
        const last = lastRun(runs)
        expect(typesOf(last)).toEqual([
            ActionType.DropOut,
            ActionType.AwardShare,
            ActionType.FinishBuild,
            ActionType.PayDividends
        ])
        expect(metadataOf(last.processed[2])).toMatchObject({ saleMarker: 2 })
        expect(metadataOf(last.processed[3])).toEqual({
            turn: 1,
            payouts: { dana: 6, rhys: 3, ann: 5, tovah: 3 }
        })
        const state = afterAll(runs)
        expect(state.saleMarker).toBe(0)
        expect(state.getPlayerState('dana').cash).toBe(36)
        expect(state.getPlayerState('rhys').cash).toBe(33)
        expect(state.getPlayerState('ann').cash).toBe(35)
        expect(state.getPlayerState('tovah').cash).toBe(33)
        expect(state.machineState).toBe(MachineState.ChoosingAction)
        expect(state.activePlayerIds).toEqual(['ann'])
    })

    it('pays $5 for a Charter share whose Common is unsold, $3 for one whose Common is sold, and $3 for a Common share', () => {
        expect(dividendsDue(stateAt(HOLDINGS))).toEqual({ dana: 8, rhys: 0, ann: 5, tovah: 3 })
    })

    it('is taken back with the sale on Undo, dividends and all', () => {
        const last = lastRun(runActions(stateAt({ ...HOLDINGS, saleMarker: 1 }), SELL_SC_COMMON))
        expect(undoRun(last)).toEqual(last.before)
    })
})
